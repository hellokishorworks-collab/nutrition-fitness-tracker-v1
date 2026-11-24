import React, { useState, useEffect, useRef } from 'react';
import { MealEntry, MealType, FoodItem, ImageValidationStatus } from '../../types';
import {
  calculateMealTotals,
  COMMON_FOOD_DATABASE,
  formatKcal,
  formatGrams,
  COOKING_OIL_PER_TSP,
  scaleFoodItemByQuantity,
  scaleFoodItemByGrams,
  buildFoodItemFromDatabaseEntry,
} from '../../utils/nutritionCalculations';
import {
  findSampleMealAsset,
  resolvePreviewImageSrc,
  resolveApiImagePayload,
  buildSampleDemoBreakdown,
} from '../../data/sampleMeals';
import { NutritionConfidenceBadge } from '../common/NutritionConfidenceBadge';
import {
  ArrowLeft,
  Check,
  RefreshCw,
  AlertTriangle,
  Info,
  Plus,
  Trash2,
  Scale,
  Sparkles,
  Calendar,
  X,
  ChevronDown,
  ChevronUp,
  ImageOff,
} from 'lucide-react';

interface PhotoAnalysisReviewScreenProps {
  photoSrc: string;
  selectedDate: string;
  initialMealType?: MealType;
  onConfirmMeal: (meal: MealEntry) => void;
  onRetake: () => void;
  onSwitchToManual: () => void;
}

function formatFriendlyScanError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('gemini_api_key') || lower.includes('not configured') || lower.includes('secrets')) {
    return 'AI photo scanning is not configured on this server yet. You can try a local sample breakdown or log this meal manually.';
  }
  if (lower.includes('rate limit') || lower.includes('429')) {
    return 'You have reached the temporary scan limit. Wait a few minutes or log manually offline.';
  }
  if (lower.includes('timeout') || lower.includes('timed out')) {
    return 'Photo analysis took too long. Check your connection and retry, or switch to manual logging.';
  }
  return rawMessage || 'Could not analyze this photo right now. Please retry or log manually.';
}

export const PhotoAnalysisReviewScreen: React.FC<PhotoAnalysisReviewScreenProps> = ({
  photoSrc,
  selectedDate,
  initialMealType,
  onConfirmMeal,
  onRetake,
  onSwitchToManual,
}) => {
  const [mealType, setMealType] = useState<MealType>(initialMealType || 'lunch');
  const [mealDate, setMealDate] = useState<string>(selectedDate);
  const [title, setTitle] = useState<string>('Analyzing meal...');
  const [overallDesc, setOverallDesc] = useState<string>('');
  const [candidates, setCandidates] = useState<FoodItem[]>([]);
  const [oilAssumptions, setOilAssumptions] = useState<string[]>([]);
  const [uncertaintyNotes, setUncertaintyNotes] = useState<string[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [demoFallbackNotice, setDemoFallbackNotice] = useState<string | null>(null);
  const [analysisCompleted, setAnalysisCompleted] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [imageLoadFailed, setImageLoadFailed] = useState<boolean>(false);
  const [showMicros, setShowMicros] = useState<boolean>(false);
  const [showAddPicker, setShowAddPicker] = useState<boolean>(false);
  const [replacingItemId, setReplacingItemId] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState<string>('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editGramsVal, setEditGramsVal] = useState<string>('');
  const [oilAdjustmentTsp, setOilAdjustmentTsp] = useState<number>(0);
  const [retryCount, setRetryCount] = useState<number>(0);
  const [imageStatus, setImageStatus] = useState<ImageValidationStatus | null>(null);
  const sessionIdempotencyKeyRef = useRef<string>(
    `meal_photo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  );

  const previewUrl = resolvePreviewImageSrc(photoSrc);
  const apiImagePayload = resolveApiImagePayload(photoSrc);
  const matchingSample = findSampleMealAsset(photoSrc);

  useEffect(() => {
    setImageLoadFailed(false);
    sessionIdempotencyKeyRef.current = `meal_photo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }, [photoSrc]);

  // 1. Analyze Photograph via Express Gemini Endpoint
  useEffect(() => {
    let isMounted = true;

    async function analyzePhoto() {
      setIsLoading(true);
      setAnalysisError(null);
      setErrorCode(null);
      setDemoFallbackNotice(null);
      setAnalysisCompleted(false);

      try {
        const response = await fetch('/api/analyze-food-photo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image: apiImagePayload,
          }),
        });

        const data = await response.json();

        if (!isMounted) return;

        if (!response.ok || !data.success) {
          const code = typeof data.code === 'string' ? data.code : null;
          const isConfigOrBillingIssue =
            response.status === 503 ||
            code === 'API_KEY_MISSING' ||
            code === 'BILLING_REQUIRED' ||
            code === 'API_KEY_INVALID' ||
            code === 'API_DISABLED' ||
            String(data.error || '').toLowerCase().includes('gemini_api_key');

          // Auto-fallback to verified local DB demo breakdown when scanning a built-in sample
          if (isConfigOrBillingIssue && matchingSample) {
            const demo = buildSampleDemoBreakdown(matchingSample);
            setTitle(demo.mealTitle);
            if (!initialMealType) {
              setMealType(matchingSample.mealType);
            }
            setOverallDesc(demo.overallDescription);
            setCandidates(demo.items);
            setOilAssumptions(demo.oilAndSauceAssumptions);
            setUncertaintyNotes(demo.uncertaintyNotes);
            setDemoFallbackNotice(
              code === 'BILLING_REQUIRED'
                ? 'Showing verified local database demo breakdown (your Gemini API project requires billing or a free-tier project key for live vision).'
                : 'Showing verified local database demo breakdown. Configure a working GEMINI_API_KEY in .env.local for live Gemini AI vision.'
            );
            setAnalysisCompleted(true);
            return;
          }

          setErrorCode(code || (response.status === 503 ? 'API_KEY_MISSING' : null));
          throw new Error(data.error || 'Failed to analyze photograph.');
        }

        setTitle(data.mealTitle || 'Scanned Meal');
        setImageStatus(data.image_status || 'food_detected');
        // Preserve user-selected mealType; only apply AI suggestion when none was preselected
        if (
          !initialMealType &&
          data.suggestedMealType &&
          ['breakfast', 'lunch', 'dinner', 'snack'].includes(data.suggestedMealType)
        ) {
          setMealType(data.suggestedMealType as MealType);
        }
        setOverallDesc(data.overallDescription || '');
        setCandidates(data.items || []);
        setOilAssumptions(data.oilAndSauceAssumptions || []);
        setUncertaintyNotes(data.uncertaintyNotes || []);
        setAnalysisCompleted(true);
      } catch (err: unknown) {
        if (!isMounted) return;
        console.error('Error during photo analysis:', err);
        const rawMsg = err instanceof Error ? err.message : 'Unable to analyze photo.';
        setAnalysisError(formatFriendlyScanError(rawMsg));
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    analyzePhoto();

    return () => {
      isMounted = false;
    };
  }, [apiImagePayload, initialMealType, retryCount]);

  // Fallback demo breakdown when testing sample photos locally without Gemini API key
  const handleLoadSampleDemo = () => {
    if (!matchingSample) return;
    const demo = buildSampleDemoBreakdown(matchingSample);
    setTitle(demo.mealTitle);
    if (!initialMealType) {
      setMealType(matchingSample.mealType);
    }
    setOverallDesc(demo.overallDescription);
    setCandidates(demo.items);
    setOilAssumptions(demo.oilAndSauceAssumptions);
    setUncertaintyNotes(demo.uncertaintyNotes);
    setAnalysisError(null);
    setAnalysisCompleted(true);
  };

  // Recalculate totals deterministically — exclude unresolved items that still require user confirmation
  const unresolvedItems = candidates.filter(
    (c) => c.dbMatchStatus === 'unresolved' && c.requiresConfirmation
  );
  const baseTotals = calculateMealTotals(candidates, { excludeUnresolved: true });
  const totalBaselineOilTsp =
    Math.round(candidates.reduce((acc, item) => acc + (item.estimatedOilTsp || 0), 0) * 10) / 10;
  const addedOilCalories = Math.round(oilAdjustmentTsp * COOKING_OIL_PER_TSP.calories);
  const addedOilFat = Math.round(oilAdjustmentTsp * COOKING_OIL_PER_TSP.fat * 10) / 10;

  const liveTotals = {
    ...baseTotals,
    calories: Math.max(0, baseTotals.calories + addedOilCalories),
    fat: Math.max(0, Math.round((baseTotals.fat + addedOilFat) * 10) / 10),
  };

  const groundedCount = candidates.filter(
    (c) => !c.isAmbiguous && (c.isDbGrounded || c.source === 'verified_db' || c.source === 'measured' || c.source === 'label')
  ).length;

  const handleConfirmUnresolvedItem = (id: string) => {
    setCandidates((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              dbMatchStatus: 'user_verified',
              requiresConfirmation: false,
              isAmbiguous: false,
            }
          : item
      )
    );
  };

  const handleQuantityAdjust = (id: string, delta: number) => {
    setCandidates((prev) =>
      prev.map((item) =>
        item.id === id ? scaleFoodItemByQuantity(item, item.quantity + delta) : item
      )
    );
  };

  const handleApplyGramsEdit = (id: string) => {
    const newGrams = Number(editGramsVal);
    if (!newGrams || newGrams <= 0) {
      setEditingItemId(null);
      return;
    }
    setCandidates((prev) =>
      prev.map((item) => (item.id === id ? scaleFoodItemByGrams(item, newGrams) : item))
    );
    setEditingItemId(null);
    setEditGramsVal('');
  };

  const handleRemoveCandidate = (id: string) => {
    setCandidates((prev) => prev.filter((c) => c.id !== id));
  };

  const handleAddItemFromCatalog = (food: (typeof COMMON_FOOD_DATABASE)[0]) => {
    const existingToReplace = replacingItemId
      ? candidates.find((c) => c.id === replacingItemId)
      : undefined;
    const newItem = buildFoodItemFromDatabaseEntry(food, {
      id: existingToReplace ? existingToReplace.id : `manual_add_${Date.now().toString(36)}`,
      grams: existingToReplace?.gramsEstimated || food.grams,
      quantity: existingToReplace
        ? Math.max(0.25, Math.round(((existingToReplace.gramsEstimated || food.grams) / food.grams) * 4) / 4)
        : 1,
      unit: 'portion',
      source: 'verified_db',
      confidence: 'medium',
    });
    if (replacingItemId) {
      setCandidates((prev) => prev.map((c) => (c.id === replacingItemId ? newItem : c)));
    } else {
      setCandidates((prev) => [...prev, newItem]);
    }
    setReplacingItemId(null);
    setShowAddPicker(false);
    setPickerSearch('');
  };

  const handleConfirm = () => {
    if (candidates.length === 0 || unresolvedItems.length > 0 || isSubmitting) return;
    setIsSubmitting(true);

    const finalUncertaintyNotes = [...uncertaintyNotes];
    if (oilAdjustmentTsp !== 0) {
      finalUncertaintyNotes.push(
        `User adjusted cooking oil by ${oilAdjustmentTsp > 0 ? `+${oilAdjustmentTsp}` : oilAdjustmentTsp} tsp (~${addedOilCalories} kcal).`
      );
    }

    const idempotencyKey = sessionIdempotencyKeyRef.current;
    const meal: MealEntry = {
      id: idempotencyKey,
      idempotencyKey,
      imageValidationStatus: imageStatus || 'food_detected',
      userId: 'user_active',
      date: mealDate,
      mealType,
      title: title.trim() || 'Food Photo Meal Log',
      foodItems: candidates,
      totalCalories: liveTotals.calories,
      totalProtein: liveTotals.protein,
      totalCarbs: liveTotals.carbs,
      totalFat: liveTotals.fat,
      totalFiber: liveTotals.fiber,
      micronutrientsSummary: liveTotals.micronutrients,
      ...(finalUncertaintyNotes.length > 0 ? { uncertaintyNotes: finalUncertaintyNotes } : {}),
      assumptionsRequiringConfirmation: oilAssumptions,
      notes: overallDesc,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onConfirmMeal(meal);
  };

  const filteredCatalog = pickerSearch.trim()
    ? COMMON_FOOD_DATABASE.filter(
        (f) =>
          f.name.toLowerCase().includes(pickerSearch.toLowerCase()) ||
          (f.nepaliName && f.nepaliName.includes(pickerSearch))
      )
    : COMMON_FOOD_DATABASE;

  return (
    <div className="max-w-xl mx-auto px-4 py-3 pb-safe-nav">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-3.5">
        <button
          type="button"
          onClick={onRetake}
          disabled={isSubmitting}
          className="flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink transition py-2 px-3 rounded-xl bg-card border border-line cursor-pointer min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft className="w-4 h-4 stroke-[1.75]" />
          <span>Retake</span>
        </button>

        <span className="text-xs font-semibold text-accent-text flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 stroke-[2]" />
          <span>Scan Review</span>
        </span>

        <button
          type="button"
          onClick={onSwitchToManual}
          disabled={isSubmitting}
          className="text-xs font-medium text-ink-muted hover:text-ink transition cursor-pointer min-h-[40px] px-2.5 flex items-center rounded-xl hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Manual Log
        </button>
      </div>

      {/* Photo Preview & Scan Result Hero Card */}
      <div className="kio-card rounded-3xl overflow-hidden mb-4">
        <div className="relative h-52 sm:h-60 bg-elevated flex items-center justify-center overflow-hidden">
          {previewUrl && !imageLoadFailed ? (
            <img
              src={previewUrl}
              alt="Scanned meal preview"
              onError={() => setImageLoadFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-ink-muted gap-2 p-4 text-center">
              <ImageOff className="w-7 h-7 stroke-[1.5]" />
              <span className="text-xs">Meal photo preview unavailable</span>
            </div>
          )}

          {/* Subtle scanning frame only while actively analyzing */}
          {isLoading && (
            <div className="absolute inset-0 bg-black/70 backdrop-blur-xs flex flex-col items-center justify-center p-4 text-center">
              <RefreshCw className="w-7 h-7 text-accent animate-spin mb-3" />
              <p className="text-sm font-semibold text-white">Analyzing meal...</p>
              <p className="text-xs text-white/75 mt-1 max-w-xs">
                Identifying dishes, estimating portions, and matching verified nutrition tables.
              </p>
            </div>
          )}
        </div>

        {/* Calm Local Demo Notice when GEMINI_API_KEY is unset */}
        {demoFallbackNotice && analysisCompleted && !isLoading && (
          <div className="px-4 py-2.5 bg-warn-soft border-t border-warn-line flex items-start gap-2 text-[11.5px] text-warn-text">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{demoFallbackNotice}</span>
          </div>
        )}

        {/* Friendly Error / Non-Food / Ambiguous / Unusable / Setup Notice State */}
        {analysisError && !isLoading && (
          <div
            className={`p-5 border-t space-y-3.5 ${
              errorCode === 'NOT_FOOD_IMAGE' ||
              errorCode === 'AMBIGUOUS_IMAGE' ||
              errorCode === 'UNUSABLE_IMAGE' ||
              errorCode === 'API_KEY_MISSING' ||
              errorCode === 'BILLING_REQUIRED' ||
              errorCode === 'API_KEY_INVALID' ||
              errorCode === 'API_DISABLED'
                ? 'bg-warn-soft border-warn-line'
                : 'bg-danger-soft border-line'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className={`w-4 h-4 shrink-0 mt-0.5 stroke-[2] ${
                  errorCode === 'NOT_FOOD_IMAGE' ||
                  errorCode === 'AMBIGUOUS_IMAGE' ||
                  errorCode === 'UNUSABLE_IMAGE' ||
                  errorCode === 'API_KEY_MISSING' ||
                  errorCode === 'BILLING_REQUIRED' ||
                  errorCode === 'API_KEY_INVALID' ||
                  errorCode === 'API_DISABLED'
                    ? 'text-warn-text'
                    : 'text-danger-text'
                }`}
              />
              <div className="text-xs leading-relaxed">
                <strong className="block text-ink font-semibold mb-0.5">
                  {errorCode === 'NOT_FOOD_IMAGE'
                    ? 'No Food Detected in This Photo'
                    : errorCode === 'AMBIGUOUS_IMAGE'
                    ? 'Meal Needs Clarification'
                    : errorCode === 'UNUSABLE_IMAGE'
                    ? 'Photo Is Too Unclear'
                    : errorCode === 'BILLING_REQUIRED'
                    ? 'Gemini API Project Requires Billing or Free-Tier Key'
                    : errorCode === 'API_KEY_INVALID'
                    ? 'Invalid AI API Key'
                    : errorCode === 'API_DISABLED'
                    ? 'AI API Not Enabled on Project'
                    : errorCode === 'API_KEY_MISSING'
                    ? 'Live AI Photo Vision Needs an API Key'
                    : 'Scan Unavailable'}
                </strong>
                <p className="text-ink-muted">{analysisError}</p>
                {errorCode === 'BILLING_REQUIRED' && (
                  <p className="text-[11px] text-ink-muted mt-1.5 bg-card/80 border border-line rounded-lg px-2.5 py-1.5">
                    Enable billing at{' '}
                    <a
                      href="https://aistudio.google.com/billing"
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent-text font-semibold underline"
                    >
                      aistudio.google.com/billing
                    </a>{' '}
                    or add a free{' '}
                    <span className="font-mono text-ink font-semibold">GROQ_API_KEY</span> to{' '}
                    <span className="font-mono text-ink font-semibold">.env.local</span>.
                  </p>
                )}
                {errorCode === 'API_KEY_MISSING' && (
                  <p className="text-[11px] text-ink-muted mt-1.5 font-mono bg-card/80 border border-line rounded-lg px-2.5 py-1.5">
                    Add <span className="text-ink font-semibold">GROQ_API_KEY=your_key</span> (free) to{' '}
                    <span className="text-ink font-semibold">.env.local</span> and restart the server.
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {(errorCode === 'NOT_FOOD_IMAGE' ||
                errorCode === 'AMBIGUOUS_IMAGE' ||
                errorCode === 'UNUSABLE_IMAGE') && (
                <button
                  type="button"
                  onClick={onRetake}
                  className="px-4 py-2.5 kio-cta-primary font-semibold text-xs rounded-full min-h-[42px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {errorCode === 'UNUSABLE_IMAGE'
                    ? 'Take a Clearer Photo'
                    : errorCode === 'AMBIGUOUS_IMAGE'
                    ? 'Retake Clearer Angle'
                    : 'Choose a Food Photo'}
                </button>
              )}
              {matchingSample &&
                errorCode !== 'NOT_FOOD_IMAGE' &&
                errorCode !== 'AMBIGUOUS_IMAGE' &&
                errorCode !== 'UNUSABLE_IMAGE' && (
                  <button
                    type="button"
                    onClick={handleLoadSampleDemo}
                    className="px-4 py-2.5 kio-cta-primary font-semibold text-xs rounded-full min-h-[42px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    Preview Demo Breakdown
                  </button>
                )}
              <button
                type="button"
                onClick={() => {
                  setTitle('Photo Meal');
                  setImageStatus('food_detected');
                  setAnalysisError(null);
                  setAnalysisCompleted(true);
                  setReplacingItemId(null);
                  setShowAddPicker(true);
                }}
                className={`px-4 py-2.5 font-semibold text-xs rounded-full min-h-[42px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  errorCode === 'NOT_FOOD_IMAGE' ||
                  errorCode === 'AMBIGUOUS_IMAGE' ||
                  errorCode === 'UNUSABLE_IMAGE'
                    ? 'bg-card border border-line text-ink hover:bg-subtle transition'
                    : 'kio-cta-primary'
                }`}
              >
                Pick Foods from Verified DB
              </button>
              <button
                type="button"
                onClick={onSwitchToManual}
                className="px-4 py-2.5 bg-card border border-line text-ink hover:bg-subtle font-semibold text-xs rounded-full transition min-h-[42px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Describe or Speak
              </button>
              <button
                type="button"
                onClick={() => setRetryCount((prev) => prev + 1)}
                className="px-3.5 py-2.5 bg-card border border-line hover:bg-subtle text-ink-muted hover:text-ink font-medium text-xs rounded-full transition min-h-[42px] cursor-pointer"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Scan Summary Hero */}
        {analysisCompleted && !isLoading && (
          <div className="p-5 border-t border-line space-y-4">
            <div className="text-center">
              <div className="mb-1.5">
                <span className="text-3xl sm:text-4xl font-bold text-ink tabular-nums tracking-tight">
                  {formatKcal(liveTotals.calories)}
                </span>
                <span className="text-sm font-medium text-ink-muted ml-1.5">kcal</span>
              </div>

              {/* Inline Editable Meal Title */}
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-label="Meal title"
                placeholder="Name this meal..."
                className="w-full max-w-xs mx-auto block text-center text-sm font-semibold text-ink bg-transparent border-b border-transparent hover:border-line focus:border-accent focus:outline-none pb-0.5 transition"
              />
            </div>

            {/* Clean 4-Macro Row (unified semantic macro color tokens matching Today) */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: 'Protein', val: liveTotals.protein, color: 'var(--macro-protein)' },
                { label: 'Carbs', val: liveTotals.carbs, color: 'var(--macro-carbs)' },
                { label: 'Fat', val: liveTotals.fat, color: 'var(--macro-fat)' },
                { label: 'Fiber', val: liveTotals.fiber, color: 'var(--macro-fiber)' },
              ].map((m) => (
                <div key={m.label} className="bg-subtle rounded-xl p-2.5 text-center">
                  <span className="text-[11px] font-medium text-ink-muted flex items-center justify-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: m.color }} aria-hidden="true" />
                    {m.label}
                  </span>
                  <span className="text-sm font-bold text-ink tabular-nums block mt-0.5">
                    {formatGrams(m.val)}g
                  </span>
                </div>
              ))}
            </div>

            {/* Honest Provenance Strip */}
            <div className="bg-subtle rounded-xl px-3 py-2 flex items-center justify-between text-[11px] text-ink-muted">
              <span>
                <strong className="text-ink font-semibold tabular-nums">
                  {groundedCount}/{candidates.length}
                </strong>{' '}
                matched to verified food tables
              </span>
              <span className="text-accent-text font-semibold">Editable before saving</span>
            </div>
          </div>
        )}
      </div>

      {/* Target Meal Type & Editable Date */}
      {analysisCompleted && !isLoading && (
        <div className="bg-card border border-line rounded-2xl p-3.5 mb-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setMealType(t)}
                aria-pressed={mealType === t}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg capitalize transition cursor-pointer ${
                  mealType === t
                    ? 'bg-accent text-white font-semibold'
                    : 'text-ink-muted hover:text-ink hover:bg-subtle'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <label className="text-xs text-ink-muted flex items-center gap-1.5 bg-subtle px-2.5 py-1.5 rounded-lg border border-line">
            <Calendar className="w-3.5 h-3.5 stroke-[1.75]" />
            <input
              type="date"
              value={mealDate}
              onChange={(e) => setMealDate(e.target.value)}
              aria-label="Meal date"
              className="bg-transparent text-ink font-medium text-xs focus:outline-none cursor-pointer"
            />
          </label>
        </div>
      )}

      {/* Detected Food Components */}
      {analysisCompleted && !isLoading && (
        <div className="bg-card border border-line rounded-2xl p-4 mb-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-line">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Items ({candidates.length})
            </span>
            <button
              type="button"
              onClick={() => setShowAddPicker(true)}
              className="flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Dish</span>
            </button>
          </div>

          <div className="divide-y divide-line">
            {candidates.map((item) => {
              const isUnresolved = item.dbMatchStatus === 'unresolved' && item.requiresConfirmation;
              return (
                <div key={item.id} className="py-3 first:pt-1 last:pb-1 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-sm font-semibold text-ink truncate">
                          {item.name}
                        </span>
                        <NutritionConfidenceBadge item={item} compact />
                        {isUnresolved && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-warn-soft text-warn-text border border-warn-line">
                            Unmatched · Confirm or Replace
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-ink-muted block mt-0.5">
                        {item.portionDescription} (~{item.gramsEstimated || 100}g{' '}
                        {item.portionBasis === 'user_weighed' ? 'weighed' : 'image-estimated'})
                        {item.estimatedOilTsp !== undefined && item.estimatedOilTsp > 0
                          ? ` · ~${item.estimatedOilTsp} tsp oil`
                          : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-semibold text-ink tabular-nums">
                        {isUnresolved ? `~${item.calories} kcal (unconfirmed)` : `~${item.calories} kcal`}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCandidate(item.id)}
                        className="p-1.5 text-ink-muted hover:text-danger-text rounded-lg hover:bg-subtle transition cursor-pointer"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5 stroke-[1.75]" />
                      </button>
                    </div>
                  </div>

                  {/* Unresolved Item Resolution Bar */}
                  {isUnresolved && (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-warn-soft border border-warn-line text-[11px] text-warn-text">
                      <span>Not matched to verified food tables — excluded from totals until resolved.</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setReplacingItemId(item.id);
                            setPickerSearch(item.name.split(' ')[0] || '');
                            setShowAddPicker(true);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-accent text-white font-semibold cursor-pointer hover:bg-accent-hover transition"
                        >
                          Match in DB
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmUnresolvedItem(item.id)}
                          className="px-2.5 py-1 rounded-lg bg-card border border-line text-ink font-semibold cursor-pointer hover:bg-subtle transition"
                        >
                          Keep Estimate
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Serving, Replace & Weight Adjuster */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-subtle px-2.5 py-1.5 rounded-xl">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-ink-muted">Portion:</span>
                      <div className="flex items-center bg-card border border-line rounded-lg overflow-hidden">
                        <button
                          type="button"
                          onClick={() => handleQuantityAdjust(item.id, -0.25)}
                          className="px-2.5 py-1 text-ink hover:bg-subtle font-semibold cursor-pointer"
                          aria-label={`Decrease ${item.name} serving`}
                        >
                          −
                        </button>
                        <span className="px-2 text-xs font-semibold text-ink tabular-nums">
                          {item.quantity}x
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQuantityAdjust(item.id, 0.25)}
                          className="px-2.5 py-1 text-ink hover:bg-subtle font-semibold cursor-pointer"
                          aria-label={`Increase ${item.name} serving`}
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setReplacingItemId(item.id);
                          setPickerSearch('');
                          setShowAddPicker(true);
                        }}
                        className="text-[11px] font-semibold text-ink-muted hover:text-ink cursor-pointer"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItemId(item.id);
                          setEditGramsVal(String(item.gramsEstimated || 100));
                        }}
                        className="flex items-center gap-1 text-[11px] font-semibold text-accent-text hover:underline cursor-pointer"
                      >
                        <Scale className="w-3 h-3 stroke-[1.75]" />
                        <span>Weigh (g)</span>
                      </button>
                    </div>
                  </div>

                  {editingItemId === item.id && (
                    <div className="flex items-center gap-2 p-2 bg-accent-soft rounded-xl border border-line animate-fade-in">
                      <input
                        type="number"
                        placeholder="150"
                        value={editGramsVal}
                        onChange={(e) => setEditGramsVal(e.target.value)}
                        className="w-24 bg-card border border-line rounded-lg px-2.5 py-1 text-xs text-ink tabular-nums focus:outline-none focus:border-accent"
                      />
                      <span className="text-xs text-ink">g</span>
                      <button
                        type="button"
                        onClick={() => handleApplyGramsEdit(item.id)}
                        className="px-3 py-1 bg-accent hover:bg-accent-hover text-white rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        Apply
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingItemId(null)}
                        className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Cooking Oil / Ghee Calibration */}
          <div className="pt-3 border-t border-line space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-ink block">Cooking Oil / Ghee</span>
                <span className="text-[11px] text-ink-muted block">
                  Baseline ~{totalBaselineOilTsp} tsp · 1 tsp = {COOKING_OIL_PER_TSP.fat}g fat (~{Math.round(COOKING_OIL_PER_TSP.calories)} kcal)
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setOilAdjustmentTsp((prev) => Math.max(-Math.max(1, totalBaselineOilTsp), prev - 0.5))}
                  className="w-8 h-8 rounded-lg bg-subtle text-ink font-semibold hover:bg-elevated flex items-center justify-center cursor-pointer"
                  aria-label="Decrease cooking oil"
                >
                  −
                </button>
                <span className="text-xs font-semibold tabular-nums px-1 min-w-[3.5rem] text-center text-ink">
                  {oilAdjustmentTsp > 0 ? `+${oilAdjustmentTsp}` : oilAdjustmentTsp} tsp
                </span>
                <button
                  type="button"
                  onClick={() => setOilAdjustmentTsp((prev) => Math.min(3, prev + 0.5))}
                  className="w-8 h-8 rounded-lg bg-subtle text-ink font-semibold hover:bg-elevated flex items-center justify-center cursor-pointer"
                  aria-label="Increase cooking oil"
                >
                  +
                </button>
              </div>
            </div>
            {oilAssumptions.length > 0 && (
              <div className="bg-subtle rounded-xl p-2.5 text-[11px] text-ink-muted space-y-0.5">
                {oilAssumptions.map((note, idx) => (
                  <p key={idx}>• {note}</p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Uncertainty Notes (Semantic Theme Tokens) */}
      {analysisCompleted && !isLoading && uncertaintyNotes.length > 0 && (
        <div className="bg-warn-soft border border-warn-line rounded-2xl p-3.5 mb-4 flex items-start gap-2.5 text-xs text-warn-text">
          <Info className="w-4 h-4 text-warn-text shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-semibold block text-ink">Estimate Notes</span>
            {uncertaintyNotes.map((note, idx) => (
              <p key={idx} className="text-[11px] leading-snug">
                • {note}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible Micronutrients */}
      {analysisCompleted && !isLoading && (
        <div className="bg-card border border-line rounded-2xl p-3.5 mb-4">
          <button
            type="button"
            onClick={() => setShowMicros(!showMicros)}
            className="w-full flex items-center justify-between text-xs font-semibold text-ink cursor-pointer"
            aria-expanded={showMicros}
          >
            <span>Micronutrients</span>
            {showMicros ? (
              <ChevronUp className="w-4 h-4 text-ink-muted" />
            ) : (
              <ChevronDown className="w-4 h-4 text-ink-muted" />
            )}
          </button>

          {showMicros && (
            <div className="grid grid-cols-3 gap-2 pt-3 mt-2.5 border-t border-line text-xs">
              {[
                { label: 'Iron', val: liveTotals.micronutrients.ironMg, unit: 'mg' },
                { label: 'Calcium', val: liveTotals.micronutrients.calciumMg, unit: 'mg' },
                { label: 'Potassium', val: liveTotals.micronutrients.potassiumMg, unit: 'mg' },
                { label: 'Sodium', val: liveTotals.micronutrients.sodiumMg, unit: 'mg' },
                { label: 'Magnesium', val: liveTotals.micronutrients.magnesiumMg, unit: 'mg' },
                { label: 'Zinc', val: liveTotals.micronutrients.zincMg, unit: 'mg' },
                { label: 'Vitamin C', val: liveTotals.micronutrients.vitCMg, unit: 'mg' },
                { label: 'Vit B12', val: liveTotals.micronutrients.vitB12Mcg, unit: 'mcg' },
                { label: 'Vitamin A', val: liveTotals.micronutrients.vitAIu, unit: 'IU' },
              ].map((m) => (
                <div key={m.label} className="bg-subtle p-2 rounded-xl">
                  <span className="text-[10px] text-ink-muted block">{m.label}</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {m.val !== undefined ? `${m.val} ${m.unit}` : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Primary Action (requires explicit confirmation & zero unresolved unmatched items) */}
      {analysisCompleted && !isLoading && (
        <div className="space-y-2">
          {unresolvedItems.length > 0 && (
            <p className="text-xs text-center text-warn-text bg-warn-soft border border-warn-line rounded-xl px-3 py-2 font-medium">
              Resolve {unresolvedItems.length} unmatched item{unresolvedItems.length > 1 ? 's' : ''} above (Match in DB, Keep Estimate, or Remove) before saving.
            </p>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            disabled={candidates.length === 0 || unresolvedItems.length > 0 || isSubmitting}
            className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-full kio-cta-primary disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-sm min-h-[48px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Saving Meal...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4 stroke-[2.25]" />
                <span>
                  {unresolvedItems.length > 0
                    ? `Confirm ${unresolvedItems.length} Unmatched Item${unresolvedItems.length > 1 ? 's' : ''} First`
                    : 'Confirm & Log Meal to Diary'}
                </span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Missing / Replacement Dish Catalog Picker */}
      {showAddPicker && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={replacingItemId ? 'Replace dish from verified database' : 'Add dish from verified database'}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowAddPicker(false);
              setReplacingItemId(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
        >
          <div className="w-full sm:max-w-sm bg-card rounded-t-3xl sm:rounded-2xl border border-line p-4 shadow-xl space-y-3 max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b border-line">
              <span className="text-sm font-semibold text-ink">
                {replacingItemId ? 'Replace with Verified Food' : 'Add Dish'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowAddPicker(false);
                  setReplacingItemId(null);
                }}
                className="w-8 h-8 rounded-full bg-subtle flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
                aria-label="Close dish picker"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              placeholder="Search Dal Bhat, Momo, Roti, Eggs..."
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent"
            />

            <div className="flex-1 overflow-y-auto divide-y divide-line">
              {filteredCatalog.slice(0, 18).map((food) => (
                <button
                  key={food.id}
                  type="button"
                  onClick={() => handleAddItemFromCatalog(food)}
                  className="w-full py-2.5 px-2 hover:bg-subtle rounded-lg text-left transition flex items-center justify-between cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <span className="text-xs font-semibold text-ink block truncate">
                      {food.name}
                    </span>
                    <span className="text-[10px] text-ink-muted block truncate">
                      {food.defaultPortion} · {food.grams}g
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-accent-text tabular-nums shrink-0">
                    {food.kcal} kcal
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
