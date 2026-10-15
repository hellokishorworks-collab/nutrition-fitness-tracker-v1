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
} from 'lucide-react';

export interface PhotoAnalysisResult {
  mealTitle: string;
  suggestedMealType: MealType;
  overallDescription: string;
  items: FoodItem[];
  oilAndSauceAssumptions: string[];
  uncertaintyNotes: string[];
}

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

  // Analysis Lifecycle States
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisCompleted, setAnalysisCompleted] = useState<boolean>(false);

  // Correction Edit States (purely local - no repeated AI calls)
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editGramsVal, setEditGramsVal] = useState<string>('');
  const [oilAdjustmentTsp, setOilAdjustmentTsp] = useState<number>(0);
  const [showAddPicker, setShowAddPicker] = useState<boolean>(false);
  const [pickerSearch, setPickerSearch] = useState<string>('');
  const [retryCount, setRetryCount] = useState<number>(0);

  // Keyboard navigation & Escape key support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingItemId) setEditingItemId(null);
        else if (showAddPicker) setShowAddPicker(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingItemId, showAddPicker]);

  // 1. Trigger Server-Side Analysis on Mount (or when photo/retry changes)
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
          throw new Error(data.error || 'Failed to analyze photograph. Server returned an error.');
        }

        // Apply structured AI output
        setTitle(data.mealTitle || 'Analyzed Meal');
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

  // Recalculate totals dynamically with any added oil adjustment
  const baseTotals = calculateMealTotals(candidates);
  const addedOilCalories = oilAdjustmentTsp * 45; // ~45 kcal per tsp oil
  const addedOilFat = oilAdjustmentTsp * 5; // ~5g fat per tsp oil

  const liveTotals = {
    ...baseTotals,
    calories: baseTotals.calories + addedOilCalories,
    fat: Math.round((baseTotals.fat + addedOilFat) * 10) / 10,
  };

  // Local Correction Handlers (Does NOT call Gemini)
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

  const handleApplyCustomGrams = (id: string) => {
    const newGrams = Number(editGramsVal);
    if (!newGrams || newGrams <= 0) return;

    setCandidates((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const oldGrams = item.gramsEstimated || 100;
          const ratio = newGrams / oldGrams;
          return {
            ...item,
            gramsEstimated: newGrams,
            portionDescription: `${newGrams}g measured weight`,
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

  // Confirm and Save to Firestore
  const handleConfirm = () => {
    if (candidates.length === 0) return;

    // Combine assumptions and user oil adjustments
    const finalUncertaintyNotes = [...uncertaintyNotes];
    if (oilAdjustmentTsp !== 0) {
      finalUncertaintyNotes.push(
        `User adjusted cooking oil by ${oilAdjustmentTsp > 0 ? `+${oilAdjustmentTsp}` : oilAdjustmentTsp} tsp (~${addedOilCalories} kcal).`
      );
    }

    const meal: MealEntry = {
      id: 'meal_photo_' + Date.now().toString(36),
      userId: 'user_active', // Stamped with authenticated user ID in firestoreService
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
      uncertaintyNotes: finalUncertaintyNotes.length > 0 ? finalUncertaintyNotes : undefined,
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
    <div className="max-w-2xl mx-auto px-4 py-4 pb-28">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={onRetake}
          className="flex items-center gap-1.5 text-xs text-[#777777] hover:text-[#171717] transition py-1.5 px-3 rounded-xl bg-white border border-[#EAEAE7] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Change Photo</span>
        </button>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#19B58A] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Photo Analysis</span>
        </span>
        <button
          onClick={onSwitchToManual}
          className="text-xs text-[#777777] hover:text-[#171717] transition cursor-pointer"
        >
          Manual Entry
        </button>
      </div>

      {/* Image Preview & Status Card */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl overflow-hidden mb-5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="relative h-48 sm:h-60 bg-[#F5F5F3] flex items-center justify-center overflow-hidden">
          {photoSrc ? (
            <img
              src={photoSrc}
              alt="Meal captured"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="text-[#999999] text-xs flex flex-col items-center gap-1">
              <Camera className="w-6 h-6" />
              <span>No image preview</span>
            </div>
          )}

          {/* Loading Overlay */}
          {isLoading && (
            <div className="absolute inset-0 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center">
              <RefreshCw className="w-8 h-8 text-[#19B58A] animate-spin mb-3" />
              <p className="text-sm font-bold text-[#171717]">Analyzing Photo with Gemini AI...</p>
              <p className="text-xs text-[#777777] mt-1 max-w-xs">
                Detecting individual food items, estimating portion weights, and calculating nutrition breakdown.
              </p>
            </div>
          )}
        </div>

        {/* Error Banner */}
        {analysisError && !isLoading && (
          <div className="p-4 bg-rose-50 border-t border-rose-200 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-800">
                <strong className="block text-rose-900 font-bold mb-0.5">Analysis Unsuccessful:</strong>
                <p>{analysisError}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRetryCount((prev) => prev + 1)}
                className="px-4 py-2.5 bg-[#19B58A] hover:bg-[#159a75] text-white font-semibold text-xs rounded-xl transition min-h-[44px] cursor-pointer"
              >
                Retry Analysis
              </button>
              <button
                type="button"
                onClick={onSwitchToManual}
                className="px-4 py-2.5 bg-[#F5F5F3] hover:bg-[#EAEAE7] text-[#171717] font-semibold text-xs rounded-xl transition min-h-[44px] cursor-pointer"
              >
                Switch to Manual Entry
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mandatory Uncertainty Disclaimer */}
      {analysisCompleted && !isLoading && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-5 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 leading-relaxed">
            <strong className="text-amber-950 block mb-0.5 font-semibold">Photo Estimation Notice:</strong>
            <p>
              A photograph cannot reliably detect exact food mass, hidden cooking fats, added sugar, or internal recipe depth. Please review the items below and make corrections before saving.
            </p>
          </div>
        </div>
      )}

      {/* Editable Meal Meta & Energy Card */}
      {analysisCompleted && !isLoading && (
        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-5 mb-5 space-y-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealType)}
                  className="text-[11px] font-bold uppercase tracking-wider bg-[#E4F6EF] text-[#19B58A] border border-[#19B58A]/30 rounded-lg px-2.5 py-1 focus:outline-none focus:border-[#19B58A]"
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snack">Snack</option>
                </select>

                <div className="flex items-center gap-1 text-[11px] text-[#777777] bg-[#F5F5F3] border border-[#EAEAE7] rounded-lg px-2.5 py-1">
                  <Calendar className="w-3.5 h-3.5 text-[#999999]" />
                  <input
                    type="date"
                    value={mealDate}
                    onChange={(e) => setMealDate(e.target.value)}
                    className="bg-transparent text-[#171717] focus:outline-none text-[11px]"
                  />
                </div>
              </div>

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Meal title..."
                className="text-lg md:text-xl font-bold text-[#171717] bg-transparent border-b border-dashed border-[#EAEAE7] focus:outline-none focus:border-[#19B58A] w-full pb-0.5"
              />
              {overallDesc && (
                <p className="text-xs text-[#777777] leading-relaxed italic">{overallDesc}</p>
              )}
            </div>

            <div className="sm:text-right shrink-0 bg-[#F5F5F3] p-3 rounded-xl border border-[#EAEAE7]">
              <span className="text-2xl font-bold text-[#171717] tabular-nums block">
                ~{liveTotals.calories} <span className="text-xs text-[#777777] font-normal">kcal</span>
              </span>
              <span className="text-[11px] text-[#777777]">Total estimated energy</span>
            </div>
          </div>

          {/* Macros Bar */}
          <div className="grid grid-cols-4 gap-2 pt-3 border-t border-[#EAEAE7]">
            <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7] text-center">
              <span className="text-[10px] text-[#777777] block font-medium">Protein</span>
              <span className="text-sm font-bold text-[#171717] tabular-nums">{liveTotals.protein}g</span>
            </div>
            <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7] text-center">
              <span className="text-[10px] text-[#777777] block font-medium">Carbs</span>
              <span className="text-sm font-bold text-[#171717] tabular-nums">{liveTotals.carbs}g</span>
            </div>
            <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7] text-center">
              <span className="text-[10px] text-[#777777] block font-medium">Fat</span>
              <span className="text-sm font-bold text-[#171717] tabular-nums">{liveTotals.fat}g</span>
            </div>
            <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7] text-center">
              <span className="text-[10px] text-[#777777] block font-medium">Fiber</span>
              <span className="text-sm font-bold text-[#171717] tabular-nums">{liveTotals.fiber}g</span>
            </div>
          </div>
        </div>
      )}

      {/* Cooking Oil & Sauce Correction Slider / Buttons */}
      {analysisCompleted && !isLoading && (
        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 mb-5 space-y-2 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#171717]">
              <Flame className="w-4 h-4 text-amber-500" />
              <span>Cooking Oil / Ghee Adjustment</span>
            </div>
            <span className="text-xs font-bold text-amber-600 tabular-nums">
              {oilAdjustmentTsp > 0 ? `+${oilAdjustmentTsp}` : oilAdjustmentTsp} tsp (~{addedOilCalories} kcal)
            </span>
          </div>
          <p className="text-[11px] text-[#777777]">
            Did this meal use more or less oil/ghee than customary home tempering?
          </p>
          <div className="flex items-center gap-2 pt-1">
            {[-1, -0.5, 0, 1, 2].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setOilAdjustmentTsp(val)}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                  oilAdjustmentTsp === val
                    ? 'bg-amber-600 border-amber-600 text-white'
                    : 'bg-[#F5F5F3] border-[#EAEAE7] text-[#777777] hover:text-[#171717]'
                }`}
              >
                {val === 0 ? 'Standard' : `${val > 0 ? `+${val}` : val} tsp`}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Candidate Items List with Interactive User Corrections */}
      {analysisCompleted && !isLoading && (
        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 mb-5 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#777777]">
              Detected Ingredients ({candidates.length})
            </h3>
            <button
              type="button"
              onClick={() => setShowAddPicker(!showAddPicker)}
              className="flex items-center gap-1 text-xs font-semibold text-[#19B58A] hover:text-[#159a75] px-2.5 py-1 rounded-lg bg-[#E4F6EF] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddPicker ? 'Close' : 'Add Missing Item'}</span>
            </button>
          </div>

          {/* Missing Item Catalog Dropdown */}
          {showAddPicker && (
            <div className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl p-3 space-y-2 mb-3">
              <input
                type="text"
                placeholder="Search food to add (e.g. Rice, Dal, Achar, Egg)..."
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                className="w-full bg-white border border-[#EAEAE7] rounded-lg px-3 py-2 text-xs text-[#171717] placeholder-[#999999] focus:outline-none focus:border-[#19B58A]"
                autoFocus
              />
              <div className="max-h-48 overflow-y-auto space-y-1">
                {filteredCatalog.slice(0, 10).map((food) => (
                  <div
                    key={food.id}
                    onClick={() => handleAddItemFromCatalog(food)}
                    className="p-2 rounded-lg bg-white hover:bg-[#EAEAE7] cursor-pointer flex items-center justify-between text-xs transition"
                  >
                    <span className="text-[#171717] font-medium truncate">{food.name}</span>
                    <span className="text-[#19B58A] font-bold tabular-nums shrink-0 ml-2">
                      {food.kcal} kcal
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Item Cards */}
          <div className="space-y-2.5">
            {candidates.map((item) => (
              <div
                key={item.id}
                className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCandidates((prev) =>
                            prev.map((c) => (c.id === item.id ? { ...c, name: val } : c))
                          );
                        }}
                        className="text-xs font-bold text-[#171717] bg-transparent border-b border-transparent hover:border-[#EAEAE7] focus:border-[#19B58A] focus:outline-none max-w-xs"
                      />
                      <span className="text-[10px] text-[#777777] font-mono">
                        ({item.gramsEstimated || 100}g)
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-white border border-[#EAEAE7] text-[#777777] font-mono">
                        {item.confidence || 'estimated'}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#777777] truncate mt-0.5">
                      {item.portionDescription}
                    </p>
                    <p className="text-[11px] text-[#777777] tabular-nums mt-0.5">
                      ~{item.calories} kcal · P: {item.protein}g · C: {item.carbs}g · F: {item.fat}g · Fib: {item.fiber}g
                    </p>
                  </div>

                  {/* Quantity and Action Buttons */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (editingItemId === item.id) {
                          setEditingItemId(null);
                        } else {
                          setEditingItemId(item.id);
                          setEditGramsVal(String(item.gramsEstimated || 100));
                        }
                      }}
                      className={`p-1.5 rounded-lg border text-xs flex items-center gap-1 transition cursor-pointer ${
                        editingItemId === item.id
                          ? 'bg-[#19B58A] border-[#19B58A] text-white'
                          : 'bg-white border-[#EAEAE7] text-[#777777] hover:text-[#171717]'
                      }`}
                      title="Edit measured weight in grams"
                    >
                      <Scale className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex items-center bg-white border border-[#EAEAE7] rounded-lg overflow-hidden">
                      <button
                        type="button"
                        onClick={() => handleQuantityAdjust(item.id, -0.25)}
                        className="px-2 py-1 text-[#777777] hover:text-[#171717] text-xs font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-2 py-1 text-xs text-[#171717] tabular-nums font-semibold">
                        {item.quantity}x
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuantityAdjust(item.id, 0.25)}
                        className="px-2 py-1 text-[#777777] hover:text-[#171717] text-xs font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveCandidate(item.id)}
                      className="p-1.5 text-[#999999] hover:text-[#DC2626] transition cursor-pointer"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Gram Weight Custom Input Drawer */}
                {editingItemId === item.id && (
                  <div className="flex items-center gap-2 pt-2 border-t border-[#EAEAE7]">
                    <span className="text-[11px] text-[#777777]">Measured Weight (g):</span>
                    <input
                      type="number"
                      value={editGramsVal}
                      onChange={(e) => setEditGramsVal(e.target.value)}
                      className="w-24 bg-white border border-[#EAEAE7] rounded px-2 py-1 text-xs text-[#171717] tabular-nums focus:outline-none focus:border-[#19B58A]"
                      placeholder="grams"
                    />
                    <button
                      type="button"
                      onClick={() => handleApplyCustomGrams(item.id)}
                      className="px-2.5 py-1 bg-[#19B58A] hover:bg-[#159a75] text-white text-xs font-semibold rounded cursor-pointer"
                    >
                      Apply Grams
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingItemId(null)}
                      className="px-2 py-1 text-[#777777] hover:text-[#171717] text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {item.notes && (
                  <p className="text-[10px] text-[#777777] italic bg-white px-2 py-1 rounded border border-[#EAEAE7]">
                    Preparation: {item.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Assumptions & Uncertainty List */}
      {analysisCompleted && !isLoading && (oilAssumptions.length > 0 || uncertaintyNotes.length > 0) && (
        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 mb-5 space-y-2 text-xs text-[#777777] shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <strong className="text-[#171717] uppercase tracking-wider text-[10px] block font-semibold">
            AI Inferred Assumptions:
          </strong>
          {oilAssumptions.map((note, idx) => (
            <p key={`oil_${idx}`}>• {note}</p>
          ))}
          {uncertaintyNotes.map((note, idx) => (
            <p key={`unc_${idx}`} className="text-amber-700">• {note}</p>
          ))}
        </div>
      )}

      {/* Action Confirmation Button */}
      {analysisCompleted && !isLoading && (
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <button
            type="button"
            onClick={onSwitchToManual}
            className="w-full sm:w-1/3 py-3 px-4 rounded-xl bg-white border border-[#EAEAE7] hover:bg-[#F5F5F3] text-[#777777] font-semibold text-xs transition min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#777777] focus-visible:outline-none cursor-pointer"
          >
            Switch to Manual
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={candidates.length === 0}
            className="w-full sm:w-2/3 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#19B58A] hover:bg-[#159a75] disabled:opacity-50 text-white font-semibold text-xs active:scale-[0.98] transition shadow-md min-h-[44px] cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Confirm &amp; Log to Diary</span>
          </button>
        </div>
      )}
    </div>
  );
};
