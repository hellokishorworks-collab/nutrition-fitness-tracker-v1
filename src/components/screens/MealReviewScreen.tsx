import React, { useState, useEffect } from 'react';
import { MealEntry, MealType, FoodItem } from '../../types';
import {
  calculateMealTotals,
  COMMON_FOOD_DATABASE,
  FoodCompositionEntry,
  formatKcal,
  formatGrams,
} from '../../utils/nutritionCalculations';
import {
  ArrowLeft,
  Trash2,
  BookmarkPlus,
  Check,
  AlertCircle,
  Plus,
  Scale,
  Calendar,
  Utensils,
  Tag,
  Edit2,
  AlertTriangle,
} from 'lucide-react';

interface MealReviewScreenProps {
  meal: MealEntry;
  onUpdateMeal: (updatedMeal: MealEntry) => void;
  onDeleteMeal: (mealId: string) => void;
  onSaveAsTemplate: (meal: MealEntry) => void;
  onBack: () => void;
}

export const MealReviewScreen: React.FC<MealReviewScreenProps> = ({
  meal,
  onUpdateMeal,
  onDeleteMeal,
  onSaveAsTemplate,
  onBack,
}) => {
  const [items, setItems] = useState<FoodItem[]>(meal.foodItems || []);
  const [title, setTitle] = useState(meal.title);
  const [mealType, setMealType] = useState<MealType>(meal.mealType);
  const [mealDate, setMealDate] = useState<string>(meal.date);
  const [notes, setNotes] = useState(meal.notes || '');
  const [uncertaintyNotes, setUncertaintyNotes] = useState<string[]>(meal.uncertaintyNotes || []);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editGramsVal, setEditGramsVal] = useState<string>('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDiscardModal, setShowDiscardModal] = useState(false);

  const isDirty =
    JSON.stringify(items) !== JSON.stringify(meal.foodItems || []) ||
    title !== meal.title ||
    mealType !== meal.mealType ||
    notes !== (meal.notes || '') ||
    mealDate !== meal.date;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showDiscardModal) setShowDiscardModal(false);
        else if (showDeleteConfirm) setShowDeleteConfirm(false);
        else if (showAddPicker) setShowAddPicker(false);
        else if (editingItemId) setEditingItemId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showDiscardModal, showDeleteConfirm, showAddPicker, editingItemId]);

  const handleAttemptBack = () => {
    if (isDirty) {
      setShowDiscardModal(true);
    } else {
      onBack();
    }
  };

  const totals = calculateMealTotals(items);

  const handleUpdateItemQuantity = (id: string, delta: number) => {
    setItems(
      items.map((it) => {
        if (it.id === id) {
          const newQty = Math.max(0.25, Math.round((it.quantity + delta) * 10) / 10);
          const ratio = newQty / (it.quantity || 1);
          return {
            ...it,
            quantity: newQty,
            gramsEstimated: it.gramsEstimated ? Math.round(it.gramsEstimated * ratio) : undefined,
            calories: Math.round(it.calories * ratio),
            protein: Math.round(it.protein * ratio * 10) / 10,
            carbs: Math.round(it.carbs * ratio * 10) / 10,
            fat: Math.round(it.fat * ratio * 10) / 10,
            fiber: Math.round(it.fiber * ratio * 10) / 10,
          };
        }
        return it;
      })
    );
  };

  const handleApplyCustomGrams = (id: string) => {
    const newGrams = Number(editGramsVal);
    if (!newGrams || newGrams <= 0) return;

    setItems(
      items.map((it) => {
        if (it.id === id) {
          const oldGrams = it.gramsEstimated || 100;
          const ratio = newGrams / oldGrams;
          return {
            ...it,
            gramsEstimated: newGrams,
            portionDescription: `${newGrams}g measured weight`,
            quantity: Math.round((newGrams / (oldGrams / (it.quantity || 1))) * 10) / 10,
            unit: 'grams',
            calories: Math.round(it.calories * ratio),
            protein: Math.round(it.protein * ratio * 10) / 10,
            carbs: Math.round(it.carbs * ratio * 10) / 10,
            fat: Math.round(it.fat * ratio * 10) / 10,
            fiber: Math.round(it.fiber * ratio * 10) / 10,
            source: 'measured',
            confidence: 'high',
          };
        }
        return it;
      })
    );
    setEditingItemId(null);
    setEditGramsVal('');
  };

  const handleRemoveItem = (id: string) => {
    setItems(items.filter((it) => it.id !== id));
  };

  const handleAddFoodToMeal = (entry: FoodCompositionEntry) => {
    const newItem: FoodItem = {
      id: 'fi_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      name: entry.name,
      portionDescription: entry.defaultPortion,
      quantity: 1,
      unit: 'portion',
      gramsEstimated: entry.grams,
      calories: entry.kcal,
      protein: entry.p,
      carbs: entry.c,
      fat: entry.f,
      fiber: entry.fib,
      confidence: 'medium',
      source: 'verified_db',
      micronutrients: entry.micros,
      notes: entry.preparationAssumption,
    };
    setItems([...items, newItem]);
    if (entry.preparationAssumption) {
      setUncertaintyNotes((prev) => [...prev, `${entry.name}: ${entry.preparationAssumption}`]);
    }
    setShowAddPicker(false);
    setPickerSearch('');
  };

  const handleSaveChanges = () => {
    const updated: MealEntry = {
      ...meal,
      title: title.trim() || meal.title,
      date: mealDate,
      mealType,
      notes: notes.trim(),
      foodItems: items,
      totalCalories: totals.calories,
      totalProtein: totals.protein,
      totalCarbs: totals.carbs,
      totalFat: totals.fat,
      totalFiber: totals.fiber,
      micronutrientsSummary: totals.micronutrients,
      ...(uncertaintyNotes.length > 0 ? { uncertaintyNotes } : {}),
      updatedAt: new Date().toISOString(),
    };
    onUpdateMeal(updated);
    onBack();
  };

  const filteredPicker = pickerSearch.trim()
    ? COMMON_FOOD_DATABASE.filter(
        (f) =>
          f.name.toLowerCase().includes(pickerSearch.toLowerCase()) ||
          (f.nepaliName && f.nepaliName.includes(pickerSearch)) ||
          f.keywords.some((k) => k.toLowerCase().includes(pickerSearch.toLowerCase()))
      )
    : COMMON_FOOD_DATABASE;

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-28">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={handleAttemptBack}
          aria-label="Back to Diary"
          className="flex items-center gap-1.5 text-xs text-[#777777] hover:text-[#171717] transition py-2 px-3 rounded-xl bg-white border border-[#EAEAE7] min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#19B58A] focus-visible:outline-none cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Diary</span>
        </button>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#19B58A]">
          Meal Review &amp; Edit
        </span>
        <button
          onClick={() => setShowDeleteConfirm(true)}
          className="p-2 text-[#DC2626] hover:bg-red-50 rounded-lg transition cursor-pointer"
          title="Delete Meal"
          aria-label="Delete Meal"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Delete Confirmation Modal / Banner */}
      {showDeleteConfirm && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 mb-5 space-y-3">
          <p className="text-xs text-rose-900 font-semibold">
            Are you sure you want to delete this meal record from your diary and Firestore?
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={() => onDeleteMeal(meal.id)}
              className="px-3 py-1.5 bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold rounded-lg transition cursor-pointer"
            >
              Yes, Delete Record
            </button>
            <button
              onClick={() => setShowDeleteConfirm(false)}
              className="px-3 py-1.5 bg-white border border-[#EAEAE7] text-[#777777] text-xs rounded-lg transition cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Meal Header Card */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-5 mb-5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              {/* Meal Type Select */}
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

              {/* Date Input */}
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

            {/* Editable Title */}
            <div className="relative">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Meal title..."
                className="text-lg md:text-xl font-bold text-[#171717] bg-transparent border-b border-dashed border-[#EAEAE7] focus:outline-none focus:border-[#19B58A] w-full pb-0.5"
              />
            </div>
          </div>

          <div className="sm:text-right shrink-0 bg-[#F5F5F3] p-3 rounded-xl border border-[#EAEAE7]">
            <span className="text-2xl font-bold text-[#171717] tabular-nums block">
              ~{totals.calories} <span className="text-xs text-[#777777] font-normal">kcal</span>
            </span>
            <span className="text-[11px] text-[#777777]">Total estimated energy</span>
          </div>
        </div>

        {/* Core Macros Bar */}
        <div className="grid grid-cols-4 gap-2 pt-3 border-t border-[#EAEAE7]">
          <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7] text-center">
            <span className="text-[10px] text-[#777777] block font-medium">Protein</span>
            <span className="text-sm font-bold text-[#171717] tabular-nums">{totals.protein}g</span>
          </div>
          <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7] text-center">
            <span className="text-[10px] text-[#777777] block font-medium">Carbs</span>
            <span className="text-sm font-bold text-[#171717] tabular-nums">{totals.carbs}g</span>
          </div>
          <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7] text-center">
            <span className="text-[10px] text-[#777777] block font-medium">Fat</span>
            <span className="text-sm font-bold text-[#171717] tabular-nums">{totals.fat}g</span>
          </div>
          <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7] text-center">
            <span className="text-[10px] text-[#777777] block font-medium">Fiber</span>
            <span className="text-sm font-bold text-[#171717] tabular-nums">{totals.fiber}g</span>
          </div>
        </div>
      </div>

      {/* Uncertainty & Estimation Notes */}
      {uncertaintyNotes.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-5 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 leading-relaxed">
            <strong className="text-amber-950 block mb-1 font-semibold">Portion &amp; Preparation Assumptions:</strong>
            {uncertaintyNotes.map((note, idx) => (
              <p key={idx}>• {note}</p>
            ))}
          </div>
        </div>
      )}

      {/* Individual Food Components Breakdown with live edits */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 mb-5 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#777777]">
            Individual Food Items ({items.length})
          </h3>
          <button
            type="button"
            onClick={() => setShowAddPicker(!showAddPicker)}
            className="flex items-center gap-1 text-xs font-semibold text-[#19B58A] hover:text-[#159a75] px-2.5 py-1 rounded-lg bg-[#E4F6EF] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddPicker ? 'Close Search' : 'Add Item'}</span>
          </button>
        </div>

        {/* Add Food Picker Dropdown */}
        {showAddPicker && (
          <div className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl p-3 space-y-2 mb-3">
            <input
              type="text"
              placeholder="Search verified food (e.g. Rice, Dal, Bhatmas, Chana, Chiya, Momo)..."
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              className="w-full bg-white border border-[#EAEAE7] rounded-lg px-3 py-2 text-xs text-[#171717] placeholder-[#999999] focus:outline-none focus:border-[#19B58A]"
              autoFocus
            />
            <div className="max-h-52 overflow-y-auto space-y-1 pr-1">
              {filteredPicker.slice(0, 12).map((entry) => (
                <div
                  key={entry.id}
                  onClick={() => handleAddFoodToMeal(entry)}
                  className="p-2.5 rounded-xl bg-[#F5F5F3] hover:bg-[#EAEAE7] cursor-pointer flex items-center justify-between text-xs transition"
                >
                  <div className="min-w-0 pr-2">
                    <span className="text-[#171717] font-semibold block truncate">
                      {entry.name} {entry.nepaliName && <span className="text-[#6B6B6B] font-normal">({entry.nepaliName})</span>}
                    </span>
                    <span className="text-[11px] text-[#6B6B6B] truncate block">
                      {entry.defaultPortion} · {entry.grams}g
                    </span>
                  </div>
                  <span className="text-[#0B8062] font-bold tabular-nums shrink-0">
                    {entry.kcal} kcal
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* List of current food items */}
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[#171717] truncate">{item.name}</span>
                    <span className="text-[10px] text-[#6B6B6B] font-mono">
                      ({item.gramsEstimated || 100}g)
                    </span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-white border border-[#EAEAE7] text-[#6B6B6B] font-mono">
                      {item.source}
                    </span>
                    {item.confidence && (
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded border font-mono ${
                          item.confidence === 'high'
                            ? 'bg-[#E4F6EF] border-[#19B58A]/30 text-[#0B8062]'
                            : item.confidence === 'medium'
                            ? 'bg-sky-50 border-sky-200 text-sky-700'
                            : 'bg-amber-50 border-amber-200 text-amber-700'
                        }`}
                      >
                        {item.confidence}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#6B6B6B] truncate mt-0.5">
                    {item.portionDescription}
                  </p>
                  <p className="text-[11px] text-[#171717] tabular-nums mt-0.5">
                    ~{item.calories} kcal · P: {item.protein}g · C: {item.carbs}g · F: {item.fat}g · Fib: {item.fiber}g
                  </p>
                </div>

                {/* Controls */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {/* Grams button */}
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
                        ? 'bg-[#0B8062] border-[#0B8062] text-white'
                        : 'bg-white border-[#EAEAE7] text-[#6B6B6B] hover:text-[#171717]'
                    }`}
                    title="Edit measured grams"
                  >
                    <Scale className="w-3.5 h-3.5" />
                  </button>

                  {/* Quantity step */}
                  <div className="flex items-center bg-white border border-[#EAEAE7] rounded-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() => handleUpdateItemQuantity(item.id, -0.5)}
                      className="px-2 py-1 text-[#6B6B6B] hover:text-[#171717] text-xs font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="px-2 py-1 text-xs text-[#171717] tabular-nums font-semibold">
                      {item.quantity}x
                    </span>
                    <button
                      type="button"
                      onClick={() => handleUpdateItemQuantity(item.id, 0.5)}
                      className="px-2 py-1 text-[#6B6B6B] hover:text-[#171717] text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    className="p-1.5 text-[#9CA3AF] hover:text-[#D64545] transition cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Measured Weight Direct Input Form */}
              {editingItemId === item.id && (
                <div className="flex items-center gap-2 pt-2 border-t border-[#EAEAE7]">
                  <span className="text-[11px] text-[#6B6B6B]">Measured Weight (g):</span>
                  <input
                    type="number"
                    value={editGramsVal}
                    onChange={(e) => setEditGramsVal(e.target.value)}
                    className="w-24 bg-white border border-[#EAEAE7] rounded px-2 py-1 text-xs text-[#171717] tabular-nums focus:outline-none focus:border-[#0B8062]"
                    placeholder="grams"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyCustomGrams(item.id)}
                    className="px-2.5 py-1 bg-[#0B8062] hover:bg-[#096e54] text-white text-xs font-semibold rounded cursor-pointer"
                  >
                    Apply Grams
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingItemId(null)}
                    className="px-2 py-1 text-[#6B6B6B] hover:text-[#171717] text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {item.notes && (
                <p className="text-[10px] text-[#6B6B6B] italic bg-white/60 px-2 py-1 rounded">
                  Note: {item.notes}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Selected Micronutrients Breakdown */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 mb-5 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#777777]">
            Selected Micronutrients Breakdown
          </h3>
          <span className="text-[10px] text-[#999999] font-mono">ICMR / USDA Constants</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
          <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7]">
            <span className="text-[10px] text-[#777777] block font-medium">Iron</span>
            <span className="text-xs font-bold text-[#171717] tabular-nums">
              {totals.micronutrients.ironMg ? `${totals.micronutrients.ironMg.toFixed(1)} mg` : '—'}
            </span>
          </div>
          <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7]">
            <span className="text-[10px] text-[#777777] block font-medium">Calcium</span>
            <span className="text-xs font-bold text-[#171717] tabular-nums">
              {totals.micronutrients.calciumMg ? `${Math.round(totals.micronutrients.calciumMg)} mg` : '—'}
            </span>
          </div>
          <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7]">
            <span className="text-[10px] text-[#777777] block font-medium">Potassium</span>
            <span className="text-xs font-bold text-[#171717] tabular-nums">
              {totals.micronutrients.potassiumMg ? `${Math.round(totals.micronutrients.potassiumMg)} mg` : '—'}
            </span>
          </div>
          <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7]">
            <span className="text-[10px] text-[#777777] block font-medium">Vitamin C</span>
            <span className="text-xs font-bold text-[#171717] tabular-nums">
              {totals.micronutrients.vitCMg ? `${Math.round(totals.micronutrients.vitCMg)} mg` : '—'}
            </span>
          </div>
          <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7]">
            <span className="text-[10px] text-[#777777] block font-medium">Vitamin B12</span>
            <span className="text-xs font-bold text-[#171717] tabular-nums">
              {totals.micronutrients.vitB12Mcg ? `${totals.micronutrients.vitB12Mcg.toFixed(1)} mcg` : '—'}
            </span>
          </div>
          <div className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7]">
            <span className="text-[10px] text-[#777777] block font-medium">Sodium</span>
            <span className="text-xs font-bold text-[#171717] tabular-nums">
              {totals.micronutrients.sodiumMg ? `${Math.round(totals.micronutrients.sodiumMg)} mg` : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <button
          type="button"
          onClick={() => onSaveAsTemplate(meal)}
          className="w-full sm:w-1/2 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white border border-[#EAEAE7] hover:bg-[#F5F5F3] text-[#171717] font-semibold text-xs transition min-h-[44px] cursor-pointer"
        >
          <BookmarkPlus className="w-4 h-4 text-[#19B58A]" />
          <span>Save as Quick Template</span>
        </button>

        <button
          type="button"
          onClick={handleSaveChanges}
          className="w-full sm:w-1/2 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#19B58A] hover:bg-[#159a75] text-white font-semibold text-xs active:scale-[0.98] transition shadow-sm min-h-[44px] cursor-pointer"
        >
          <Check className="w-4 h-4" />
          <span>Save Corrections (Update Document)</span>
        </button>
      </div>

      {/* Discard Changes Warning Modal */}
      {showDiscardModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discard-review-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#EAEAE7] p-6 shadow-2xl text-left space-y-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div>
              <h4 id="discard-review-title" className="text-base font-bold text-[#171717]">
                Discard Meal Changes?
              </h4>
              <p className="text-xs text-[#777777] mt-1 leading-relaxed">
                You have modified food portions or details in this meal. Discarding will revert to the saved document.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDiscardModal(false)}
                className="flex-1 py-3 rounded-xl bg-[#19B58A] hover:bg-[#159a75] text-white font-semibold text-xs transition min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#19B58A] focus-visible:outline-none cursor-pointer"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardModal(false);
                  onBack();
                }}
                className="flex-1 py-3 rounded-xl bg-[#F5F5F3] hover:bg-[#EAEAE7] text-[#DC2626] font-semibold text-xs transition min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#777777] focus-visible:outline-none cursor-pointer"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
