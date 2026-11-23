import React, { useState, useEffect } from 'react';
import { MealEntry, MealType, FoodItem } from '../../types';
import { calculateMealTotals, COMMON_FOOD_DATABASE, formatKcal, formatGrams } from '../../utils/nutritionCalculations';
import {
  ArrowLeft,
  Check,
  Camera,
  RefreshCw,
  AlertTriangle,
  Info,
  Plus,
  Trash2,
  Scale,
  Sparkles,
  ShieldAlert,
  Flame,
  Droplets,
  Edit2,
  Calendar,
  X,
  Sliders,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface PhotoAnalysisReviewScreenProps {
  photoSrc: string;
  selectedDate: string;
  initialMealType?: MealType;
  onConfirmMeal: (meal: MealEntry) => void;
  onRetake: () => void;
  onSwitchToManual: () => void;
}

export const PhotoAnalysisReviewScreen: React.FC<PhotoAnalysisReviewScreenProps> = ({
  photoSrc,
  selectedDate,
  initialMealType = 'lunch',
  onConfirmMeal,
  onRetake,
  onSwitchToManual,
}) => {
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [mealDate, setMealDate] = useState<string>(selectedDate);
  const [title, setTitle] = useState<string>('Analyzing photo...');
  const [overallDesc, setOverallDesc] = useState<string>('');
  const [candidates, setCandidates] = useState<FoodItem[]>([]);
  const [oilAssumptions, setOilAssumptions] = useState<string[]>([]);
  const [uncertaintyNotes, setUncertaintyNotes] = useState<string[]>([]);

  // Lifecycle & Submission Protection
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisCompleted, setAnalysisCompleted] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [showMicros, setShowMicros] = useState<boolean>(false);
  const [showAddPicker, setShowAddPicker] = useState<boolean>(false);
  const [pickerSearch, setPickerSearch] = useState<string>('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editGramsVal, setEditGramsVal] = useState<string>('');
  const [oilAdjustmentTsp, setOilAdjustmentTsp] = useState<number>(0);
  const [retryCount, setRetryCount] = useState<number>(0);

  // 1. Analyze Photograph via Gemini Endpoint
  useEffect(() => {
    let isMounted = true;

    async function analyzePhoto() {
      setIsLoading(true);
      setAnalysisError(null);

      try {
        const response = await fetch('/api/analyze-food-photo', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            image: photoSrc,
            userNotes: 'Nepali / South Asian meal context',
          }),
        });

        const data = await response.json();

        if (!isMounted) return;

        if (!response.ok || !data.success) {
          throw new Error(data.error || 'Failed to analyze photograph.');
        }

        setTitle(data.mealTitle || 'Scanned Meal');
        if (data.suggestedMealType && ['breakfast', 'lunch', 'dinner', 'snack'].includes(data.suggestedMealType)) {
          setMealType(data.suggestedMealType as MealType);
        }
        setOverallDesc(data.overallDescription || '');
        setCandidates(data.items || []);
        setOilAssumptions(data.oilAndSauceAssumptions || []);
        setUncertaintyNotes(data.uncertaintyNotes || []);
        setAnalysisCompleted(true);
      } catch (err: any) {
        if (!isMounted) return;
        console.error('Error during photo analysis:', err);
        setAnalysisError(
          err.message || 'Unable to analyze photo. Please verify your connection or switch to manual entry.'
        );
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
  }, [photoSrc, retryCount]);

  // Recalculate totals dynamically
  const baseTotals = calculateMealTotals(candidates);
  const addedOilCalories = oilAdjustmentTsp * 45;
  const addedOilFat = oilAdjustmentTsp * 5;

  const liveTotals = {
    ...baseTotals,
    calories: Math.max(0, baseTotals.calories + addedOilCalories),
    fat: Math.max(0, Math.round((baseTotals.fat + addedOilFat) * 10) / 10),
  };

  // Habit balance score estimation (1-10 based on macro distribution & fiber presence)
  const calculateHabitScore = () => {
    let score = 7;
    if (liveTotals.fiber >= 6) score += 1;
    if (liveTotals.protein >= 20) score += 1;
    if (liveTotals.calories > 1100) score -= 1;
    return Math.min(10, Math.max(5, score));
  };
  const habitScore = calculateHabitScore();

  // Local Item Corrections
  const handleQuantityAdjust = (id: string, delta: number) => {
    setCandidates((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const newQty = Math.max(0.25, Math.round((item.quantity + delta) * 10) / 10);
          const ratio = newQty / (item.quantity || 1);
          return {
            ...item,
            quantity: newQty,
            gramsEstimated: item.gramsEstimated ? Math.round(item.gramsEstimated * ratio) : undefined,
            calories: Math.round(item.calories * ratio),
            protein: Math.round(item.protein * ratio * 10) / 10,
            carbs: Math.round(item.carbs * ratio * 10) / 10,
            fat: Math.round(item.fat * ratio * 10) / 10,
            fiber: Math.round(item.fiber * ratio * 10) / 10,
          };
        }
        return item;
      })
    );
  };

  const handleApplyGramsEdit = (id: string) => {
    const newGrams = Number(editGramsVal);
    if (!newGrams || newGrams <= 0) {
      setEditingItemId(null);
      return;
    }

    setCandidates((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const oldGrams = item.gramsEstimated || 100;
          const ratio = newGrams / oldGrams;
          return {
            ...item,
            gramsEstimated: newGrams,
            portionDescription: `${newGrams}g weighed`,
            calories: Math.round(item.calories * ratio),
            protein: Math.round(item.protein * ratio * 10) / 10,
            carbs: Math.round(item.carbs * ratio * 10) / 10,
            fat: Math.round(item.fat * ratio * 10) / 10,
            fiber: Math.round(item.fiber * ratio * 10) / 10,
            source: 'measured',
            confidence: 'high',
          };
        }
        return item;
      })
    );
    setEditingItemId(null);
    setEditGramsVal('');
  };

  const handleRemoveCandidate = (id: string) => {
    setCandidates((prev) => prev.filter((c) => c.id !== id));
  };

  const handleAddItemFromCatalog = (food: (typeof COMMON_FOOD_DATABASE)[0]) => {
    const newItem: FoodItem = {
      id: `manual_add_${Date.now().toString(36)}`,
      name: food.name,
      portionDescription: food.defaultPortion,
      quantity: 1,
      unit: 'portion',
      gramsEstimated: food.grams,
      calories: food.kcal,
      protein: food.p,
      carbs: food.c,
      fat: food.f,
      fiber: food.fib,
      confidence: 'medium',
      source: 'verified_db',
      micronutrients: food.micros,
      notes: food.preparationAssumption,
    };
    setCandidates((prev) => [...prev, newItem]);
    setShowAddPicker(false);
    setPickerSearch('');
  };

  // Confirm and Save with Duplicate Submission Protection
  const handleConfirm = () => {
    if (candidates.length === 0 || isSubmitting) return;
    setIsSubmitting(true);

    const finalUncertaintyNotes = [...uncertaintyNotes];
    if (oilAdjustmentTsp !== 0) {
      finalUncertaintyNotes.push(
        `User adjusted cooking oil by ${oilAdjustmentTsp > 0 ? `+${oilAdjustmentTsp}` : oilAdjustmentTsp} tsp (~${addedOilCalories} kcal).`
      );
    }

    const meal: MealEntry = {
      id: 'meal_photo_' + Date.now().toString(36),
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
      // Zero-Image-Retention policy: never persist raw base64 photo payloads to Firestore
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
    <div className="max-w-xl mx-auto px-4 py-3 pb-24">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={onRetake}
          disabled={isSubmitting}
          className="flex items-center gap-1.5 text-xs text-[#6B6B6B] hover:text-[#171717] transition py-1.5 px-3 rounded-xl bg-white border border-[#EAEAE7] cursor-pointer min-h-[38px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retake Photo</span>
        </button>

        <span className="text-xs font-semibold text-[#0B8062] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Scan Results</span>
        </span>

        <button
          onClick={onSwitchToManual}
          disabled={isSubmitting}
          className="text-xs text-[#6B6B6B] hover:text-[#171717] transition cursor-pointer min-h-[38px] px-2 flex items-center"
        >
          Manual Log
        </button>
      </div>

      {/* Photo Preview & Live Analysis Viewport */}
      <div className="bg-white border border-[#EAEAE7] rounded-3xl overflow-hidden mb-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="relative h-48 sm:h-56 bg-neutral-900 flex items-center justify-center overflow-hidden">
          {photoSrc && (
            <img
              src={photoSrc}
              alt="Scanned meal"
              className="w-full h-full object-cover"
            />
          )}

          {/* Corner Viewfinder Accent (inspired by reference image) */}
          <div className="absolute inset-4 pointer-events-none border border-transparent">
            <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-white/80 rounded-tl-lg" />
            <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-white/80 rounded-tr-lg" />
            <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-white/80 rounded-bl-lg" />
            <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-white/80 rounded-br-lg" />
          </div>

          {/* Loading Overlay */}
          {isLoading && (
            <div className="absolute inset-0 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center p-4 text-center">
              <RefreshCw className="w-8 h-8 text-[#0B8062] animate-spin mb-3" />
              <p className="text-sm font-semibold text-white">Analyzing with Gemini AI...</p>
              <p className="text-xs text-white/70 mt-1 max-w-xs">
                Identifying individual dishes, estimating portions, and calculating nutrition breakdown.
              </p>
            </div>
          )}
        </div>

        {/* Error Card */}
        {analysisError && !isLoading && (
          <div className="p-4 bg-red-50 border-t border-red-200 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="text-xs text-red-800">
                <strong className="block text-red-900 font-bold mb-0.5">Scan Unsuccessful:</strong>
                <p>{analysisError}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRetryCount((prev) => prev + 1)}
                className="px-4 py-2.5 bg-[#0B8062] hover:bg-[#096e54] text-white font-semibold text-xs rounded-xl transition min-h-[44px] cursor-pointer"
              >
                Retry Scan
              </button>
              <button
                type="button"
                onClick={onSwitchToManual}
                className="px-4 py-2.5 bg-white border border-[#EAEAE7] hover:bg-[#F5F5F3] text-[#171717] font-semibold text-xs rounded-xl transition min-h-[44px] cursor-pointer"
              >
                Switch to Manual Entry
              </button>
            </div>
          </div>
        )}

        {/* Scan Summary Hero (matches Screenshot 1 middle) */}
        {analysisCompleted && !isLoading && (
          <div className="p-5 text-center border-t border-[#EAEAE7]">
            {/* Big Calorie Value */}
            <div className="mb-1">
              <span className="text-3xl sm:text-4xl font-extrabold text-[#171717] tabular-nums tracking-tight">
                {formatKcal(liveTotals.calories)}
              </span>
              <span className="text-sm font-semibold text-[#6B6B6B] ml-1.5">
                kcal
              </span>
            </div>

            {/* Meal Title & Description */}
            <h3 className="text-sm font-medium text-[#171717] truncate max-w-sm mx-auto mb-4">
              {title}
            </h3>

            {/* 3 Prominent Macro Capsules (matches reference design) */}
            <div className="grid grid-cols-3 gap-2 mb-4">
              {/* Protein Pill */}
              <div className="bg-[#FFF8EC] border border-[#FDE68A]/50 rounded-2xl p-2.5 flex flex-col items-center">
                <span className="text-[11px] text-[#B45309] font-medium flex items-center gap-1">
                  🍗 Protein
                </span>
                <span className="text-base font-bold text-[#171717] tabular-nums mt-0.5">
                  {formatGrams(liveTotals.protein)}g
                </span>
              </div>

              {/* Carbs Pill */}
              <div className="bg-[#F0F4FF] border border-[#BFDBFE]/50 rounded-2xl p-2.5 flex flex-col items-center">
                <span className="text-[11px] text-[#1D4ED8] font-medium flex items-center gap-1">
                  🌾 Carbs
                </span>
                <span className="text-base font-bold text-[#171717] tabular-nums mt-0.5">
                  {formatGrams(liveTotals.carbs)}g
                </span>
              </div>

              {/* Fat Pill */}
              <div className="bg-[#F0FDF4] border border-[#BBF7D0]/50 rounded-2xl p-2.5 flex flex-col items-center">
                <span className="text-[11px] text-[#0B8062] font-medium flex items-center gap-1">
                  🥑 Fat
                </span>
                <span className="text-base font-bold text-[#171717] tabular-nums mt-0.5">
                  {formatGrams(liveTotals.fat)}g
                </span>
              </div>
            </div>

            {/* Habit Score Indicator */}
            <div className="bg-[#F5F5F3] rounded-xl p-3 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#171717]">Habit Score:</span>
                <span className="text-xs font-bold text-[#0B8062] bg-[#E4F6EF] px-2 py-0.5 rounded-md">
                  {habitScore}/10 Balanced
                </span>
              </div>
              <span className="text-[11px] text-[#6B6B6B]">
                Fiber: {formatGrams(liveTotals.fiber)}g
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Target Meal Type & Date Selection */}
      {analysisCompleted && !isLoading && (
        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-3.5 mb-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#171717]">Log to:</span>
            <div className="flex items-center gap-1">
              {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMealType(t)}
                  className={`px-2 py-1 text-xs font-medium rounded-lg capitalize transition cursor-pointer ${
                    mealType === t ? 'bg-[#0B8062] text-white font-semibold' : 'text-[#6B6B6B] hover:text-[#171717]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="text-xs text-[#6B6B6B] flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>{mealDate}</span>
          </div>
        </div>
      )}

      {/* Detected Food Components Calibration List */}
      {analysisCompleted && !isLoading && (
        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 mb-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#EAEAE7]">
            <span className="text-xs font-bold uppercase tracking-wider text-[#171717]">
              Detected Items ({candidates.length})
            </span>
            <button
              type="button"
              onClick={() => setShowAddPicker(true)}
              className="flex items-center gap-1 text-xs font-semibold text-[#0B8062] hover:text-[#096e54] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Missing Dish</span>
            </button>
          </div>

          {/* Items List */}
          <div className="divide-y divide-[#EAEAE7]/70">
            {candidates.map((item) => (
              <div key={item.id} className="py-3 first:pt-1 last:pb-1 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h5 className="text-xs sm:text-sm font-semibold text-[#171717] truncate">
                      {item.name}
                    </h5>
                    <span className="text-[11px] text-[#6B6B6B] block">
                      {item.portionDescription} (~{item.gramsEstimated || 100}g)
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-bold text-[#171717] tabular-nums">
                      ~{item.calories} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveCandidate(item.id)}
                      className="p-1 text-[#6B6B6B] hover:text-[#D64545] rounded-md transition cursor-pointer"
                      title="Remove item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Serving & Portion Adjuster Controls */}
                <div className="flex items-center justify-between text-xs bg-[#F5F5F3] p-2 rounded-xl">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#6B6B6B]">Serving:</span>
                    <div className="flex items-center bg-white border border-[#EAEAE7] rounded-lg overflow-hidden">
                      <button
                        type="button"
                        onClick={() => handleQuantityAdjust(item.id, -0.25)}
                        className="px-2 py-0.5 text-[#171717] hover:bg-[#F5F5F3] font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-2 text-xs font-semibold text-[#171717] tabular-nums">
                        {item.quantity}x
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuantityAdjust(item.id, 0.25)}
                        className="px-2 py-0.5 text-[#171717] hover:bg-[#F5F5F3] font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Measured Weight Trigger */}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItemId(item.id);
                      setEditGramsVal(String(item.gramsEstimated || 100));
                    }}
                    className="flex items-center gap-1 text-[11px] font-semibold text-[#0B8062] hover:underline cursor-pointer"
                  >
                    <Scale className="w-3 h-3" />
                    <span>Calibrate grams</span>
                  </button>
                </div>

                {/* Grams input drawer */}
                {editingItemId === item.id && (
                  <div className="flex items-center gap-2 p-2 bg-[#E4F6EF] rounded-xl border border-[#0B8062]/30 animate-fade-in">
                    <input
                      type="number"
                      placeholder="e.g. 150"
                      value={editGramsVal}
                      onChange={(e) => setEditGramsVal(e.target.value)}
                      className="w-24 bg-white border border-[#EAEAE7] rounded-lg px-2 py-1 text-xs text-[#171717] tabular-nums"
                    />
                    <span className="text-xs text-[#171717]">grams</span>
                    <button
                      type="button"
                      onClick={() => handleApplyGramsEdit(item.id)}
                      className="px-3 py-1 bg-[#0B8062] text-white rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingItemId(null)}
                      className="text-xs text-[#6B6B6B] hover:text-[#171717] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Cooking Oil Assumption Slider */}
          <div className="pt-2 border-t border-[#EAEAE7] flex items-center justify-between text-xs">
            <div>
              <span className="font-semibold text-[#171717] block">Cooking Oil Tempering:</span>
              <span className="text-[10px] text-[#6B6B6B]">Account for mustard oil or ghee</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOilAdjustmentTsp((prev) => Math.max(-1, prev - 0.5))}
                className="w-7 h-7 rounded-lg bg-[#F5F5F3] text-[#171717] font-bold hover:bg-[#EAEAE7] flex items-center justify-center cursor-pointer"
              >
                -
              </button>
              <span className="text-xs font-semibold tabular-nums px-1">
                {oilAdjustmentTsp > 0 ? `+${oilAdjustmentTsp}` : oilAdjustmentTsp} tsp
              </span>
              <button
                type="button"
                onClick={() => setOilAdjustmentTsp((prev) => Math.min(3, prev + 0.5))}
                className="w-7 h-7 rounded-lg bg-[#F5F5F3] text-[#171717] font-bold hover:bg-[#EAEAE7] flex items-center justify-center cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Micronutrients Toggle */}
      {analysisCompleted && !isLoading && (
        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-3.5 mb-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <button
            type="button"
            onClick={() => setShowMicros(!showMicros)}
            className="w-full flex items-center justify-between text-xs font-semibold text-[#171717] cursor-pointer"
          >
            <span>Micronutrient Estimates</span>
            {showMicros ? <ChevronUp className="w-4 h-4 text-[#6B6B6B]" /> : <ChevronDown className="w-4 h-4 text-[#6B6B6B]" />}
          </button>

          {showMicros && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 mt-2 border-t border-[#EAEAE7] text-xs">
              <div className="bg-[#F5F5F3] p-2 rounded-xl">
                <span className="text-[10px] text-[#6B6B6B] block">Iron</span>
                <span className="font-bold text-[#171717]">{liveTotals.micronutrients.ironMg || '—'} mg</span>
              </div>
              <div className="bg-[#F5F5F3] p-2 rounded-xl">
                <span className="text-[10px] text-[#6B6B6B] block">Calcium</span>
                <span className="font-bold text-[#171717]">{liveTotals.micronutrients.calciumMg || '—'} mg</span>
              </div>
              <div className="bg-[#F5F5F3] p-2 rounded-xl">
                <span className="text-[10px] text-[#6B6B6B] block">Potassium</span>
                <span className="font-bold text-[#171717]">{liveTotals.micronutrients.potassiumMg || '—'} mg</span>
              </div>
              <div className="bg-[#F5F5F3] p-2 rounded-xl">
                <span className="text-[10px] text-[#6B6B6B] block">Sodium</span>
                <span className="font-bold text-[#171717]">{liveTotals.micronutrients.sodiumMg || '—'} mg</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Primary Action Buttons (Duplicate Submission Guard Included) */}
      {analysisCompleted && !isLoading && (
        <div className="flex flex-col sm:flex-row items-center gap-2.5">
          <button
            type="button"
            onClick={onSwitchToManual}
            disabled={isSubmitting}
            className="w-full sm:w-1/3 py-3 px-4 rounded-xl bg-white border border-[#EAEAE7] hover:bg-[#F5F5F3] text-[#6B6B6B] hover:text-[#171717] font-semibold text-xs transition min-h-[44px] cursor-pointer"
          >
            Switch to Manual
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={candidates.length === 0 || isSubmitting}
            className="w-full sm:w-2/3 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0B8062] hover:bg-[#096e54] disabled:opacity-60 text-white font-semibold text-xs active:scale-[0.98] transition shadow-xs min-h-[44px] cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Saving to Diary...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Confirm &amp; Log to Diary</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Missing Dish Catalog Modal */}
      {showAddPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-[#EAEAE7] p-4 shadow-xl space-y-3 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b border-[#EAEAE7]">
              <span className="text-sm font-semibold text-[#171717]">
                Add from Verified Database
              </span>
              <button
                type="button"
                onClick={() => setShowAddPicker(false)}
                className="w-7 h-7 rounded-full bg-[#F5F5F3] flex items-center justify-center text-[#6B6B6B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              placeholder="Search Dal Bhat, Momo, Roti, Eggs..."
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2 text-xs text-[#171717] focus:outline-none focus:border-[#0B8062]"
            />

            <div className="flex-1 overflow-y-auto divide-y divide-[#EAEAE7]/60">
              {filteredCatalog.slice(0, 15).map((food) => (
                <button
                  key={food.id}
                  type="button"
                  onClick={() => handleAddItemFromCatalog(food)}
                  className="w-full py-2 px-2 hover:bg-[#F5F5F3] rounded-lg text-left transition flex items-center justify-between cursor-pointer"
                >
                  <div>
                    <span className="text-xs font-semibold text-[#171717] block">
                      {food.name}
                    </span>
                    <span className="text-[10px] text-[#6B6B6B]">
                      {food.defaultPortion}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#0B8062] tabular-nums">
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
