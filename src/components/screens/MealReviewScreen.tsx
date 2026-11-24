import React, { useState } from 'react';
import { MealEntry, MealType, FoodItem } from '../../types';
import {
  calculateMealTotals,
  COMMON_FOOD_DATABASE,
  FoodCompositionEntry,
  scaleFoodItemByQuantity,
  scaleFoodItemByGrams,
  buildFoodItemFromDatabaseEntry,
} from '../../utils/nutritionCalculations';
import { NutritionConfidenceBadge } from '../common/NutritionConfidenceBadge';
import { ConfirmDialog } from '../common/ConfirmDialog';
import {
  ArrowLeft,
  Trash2,
  BookmarkPlus,
  Check,
  AlertCircle,
  Plus,
  Scale,
  Calendar,
  ChevronDown,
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
  const [replacingItemId, setReplacingItemId] = useState<string | null>(null);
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

  const handleAttemptBack = () => {
    if (isDirty) {
      setShowDiscardModal(true);
    } else {
      onBack();
    }
  };

  const hasUnresolvedItems = items.some(
    (it) => it.dbMatchStatus === 'unresolved' && it.requiresConfirmation
  );
  const totals = calculateMealTotals(items, { excludeUnresolved: true });

  const handleUpdateItemQuantity = (id: string, delta: number) => {
    setItems(
      items.map((it) => (it.id === id ? scaleFoodItemByQuantity(it, it.quantity + delta) : it))
    );
  };

  const handleApplyCustomGrams = (id: string) => {
    const newGrams = Number(editGramsVal);
    if (!newGrams || newGrams <= 0) return;

    setItems(items.map((it) => (it.id === id ? scaleFoodItemByGrams(it, newGrams) : it)));
    setEditingItemId(null);
    setEditGramsVal('');
  };

  const handleRemoveItem = (id: string) => {
    setItems(items.filter((it) => it.id !== id));
  };

  const handleAddFoodToMeal = (entry: FoodCompositionEntry) => {
    const newItem = buildFoodItemFromDatabaseEntry(entry, {
      id: replacingItemId || 'fi_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      grams: entry.grams,
      quantity: 1,
      unit: 'portion',
      source: 'verified_db',
      confidence: 'medium',
    });
    if (replacingItemId) {
      setItems((prev) => prev.map((it) => (it.id === replacingItemId ? newItem : it)));
      setReplacingItemId(null);
    } else {
      setItems([...items, newItem]);
    }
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
    <div className="max-w-2xl mx-auto px-4 py-4 pb-safe-nav space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleAttemptBack}
          aria-label="Back to Diary"
          className="flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink transition py-2 px-3 rounded-xl bg-card border border-line min-h-[44px] focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <h1 className="text-xs font-semibold uppercase tracking-wider text-accent-text">
          Meal Review &amp; Edit
        </h1>
        <button
          type="button"
          onClick={() => setShowDeleteConfirm(true)}
          className="p-2.5 text-danger-text hover:bg-danger-soft rounded-xl transition cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger"
          title="Delete Meal"
          aria-label="Delete Meal"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Meal Header Card */}
      <div className="kio-card rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              <select
                value={mealType}
                onChange={(e) => setMealType(e.target.value as MealType)}
                aria-label="Meal category"
                className="text-[11px] font-bold uppercase tracking-wider bg-accent-soft text-accent-text border border-accent/25 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-accent cursor-pointer"
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snack">Snack</option>
              </select>

              <div className="flex items-center gap-1.5 text-[11px] text-ink-muted bg-subtle border border-line rounded-lg px-2.5 py-1.5">
                <Calendar className="w-3.5 h-3.5 text-ink-muted" />
                <input
                  type="date"
                  value={mealDate}
                  onChange={(e) => setMealDate(e.target.value)}
                  aria-label="Meal date"
                  className="bg-transparent text-ink focus:outline-none text-[11px] cursor-pointer"
                />
              </div>
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Meal title..."
              aria-label="Meal title"
              className="font-serif-display text-lg md:text-xl font-bold text-ink bg-transparent border-b border-dashed border-line focus:outline-none focus:border-accent w-full pb-0.5"
            />
          </div>

          <div className="sm:text-right shrink-0 bg-subtle p-3 rounded-xl border border-line">
            <span className="text-2xl font-bold text-ink tabular-nums block">
              ~{totals.calories} <span className="text-xs text-ink-muted font-normal">kcal</span>
            </span>
            <span className="text-[11px] text-ink-muted">Total estimated energy</span>
          </div>
        </div>

        {/* Core Macros Bar */}
        <div className="grid grid-cols-4 gap-2 pt-3 border-t border-line">
          {[
            { label: 'Protein', val: `${totals.protein}g`, color: 'var(--macro-protein)' },
            { label: 'Carbs', val: `${totals.carbs}g`, color: 'var(--macro-carbs)' },
            { label: 'Fat', val: `${totals.fat}g`, color: 'var(--macro-fat)' },
            { label: 'Fiber', val: `${totals.fiber}g`, color: 'var(--macro-fiber)' },
          ].map((m) => (
            <div key={m.label} className="bg-subtle p-2.5 rounded-xl border border-line text-center">
              <div className="inline-flex items-center gap-1 justify-center">
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: m.color }} />
                <span className="text-[10px] text-ink-muted font-medium">{m.label}</span>
              </div>
              <span className="text-sm font-bold text-ink tabular-nums block mt-0.5">{m.val}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Uncertainty & Estimation Notes */}
      {uncertaintyNotes.length > 0 && (
        <div className="bg-warn-soft border border-warn-line rounded-2xl p-4 flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-warn-text shrink-0 mt-0.5" />
          <div className="text-xs text-warn-text leading-relaxed">
            <strong className="block mb-1 font-semibold">Portion &amp; Preparation Assumptions:</strong>
            {uncertaintyNotes.map((note, idx) => (
              <p key={idx}>• {note}</p>
            ))}
          </div>
        </div>
      )}

      {/* Individual Food Components Breakdown */}
      <div className="kio-card rounded-2xl p-4 md:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Individual Food Items ({items.length})
          </h2>
          <button
            type="button"
            onClick={() => {
              setReplacingItemId(null);
              setShowAddPicker(!showAddPicker);
            }}
            className="flex items-center gap-1 text-xs font-semibold text-accent-text px-2.5 py-1.5 rounded-lg bg-accent-soft hover:opacity-90 cursor-pointer transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddPicker ? 'Close Search' : 'Add Item'}</span>
          </button>
        </div>

        {/* Add Food Picker Dropdown */}
        {showAddPicker && (
          <div className="bg-subtle border border-line rounded-xl p-3 space-y-2">
            <input
              type="text"
              placeholder="Search verified food (e.g. Rice, Dal, Bhatmas, Chana, Chiya, Momo)..."
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              className="w-full bg-card border border-line rounded-lg px-3 py-2 text-xs text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent"
              autoFocus
            />
            <div className="max-h-52 overflow-y-auto space-y-1 pr-1">
              {filteredPicker.slice(0, 12).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => handleAddFoodToMeal(entry)}
                  className="w-full text-left p-2.5 rounded-xl bg-card hover:bg-elevated border border-line/60 cursor-pointer flex items-center justify-between text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <div className="min-w-0 pr-2">
                    <span className="text-ink font-semibold block truncate">
                      {entry.name}{' '}
                      {entry.nepaliName && (
                        <span className="text-ink-muted font-normal">({entry.nepaliName})</span>
                      )}
                    </span>
                    <span className="text-[11px] text-ink-muted truncate block">
                      {entry.defaultPortion} · {entry.grams}g
                    </span>
                  </div>
                  <span className="text-accent-text font-bold tabular-nums shrink-0">
                    {entry.kcal} kcal
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* List of current food items */}
        <div className="space-y-2.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-subtle border border-line rounded-xl p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-ink truncate">{item.name}</span>
                    <span className="text-[10px] text-ink-muted font-mono">
                      ({item.gramsEstimated || 100}g)
                    </span>
                    <NutritionConfidenceBadge item={item} compact />
                  </div>
                  <p className="text-[11px] text-ink-muted truncate mt-0.5">
                    {item.portionDescription}
                  </p>
                  <p className="text-[11px] text-ink tabular-nums mt-0.5">
                    ~{item.calories} kcal · P: {item.protein}g · C: {item.carbs}g · F: {item.fat}g · Fib: {item.fiber}g
                  </p>
                </div>

                {/* Controls */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setReplacingItemId(item.id);
                      setShowAddPicker(true);
                      setPickerSearch('');
                    }}
                    className="px-2 py-1.5 rounded-lg border border-line bg-card text-[10px] font-semibold text-ink-muted hover:text-ink transition cursor-pointer"
                    title="Replace with another verified food"
                    aria-label={`Replace ${item.name}`}
                  >
                    Replace
                  </button>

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
                        ? 'bg-accent border-accent text-white'
                        : 'bg-card border-line text-ink-muted hover:text-ink'
                    }`}
                    title="Edit measured grams"
                    aria-label={`Edit measured grams for ${item.name}`}
                  >
                    <Scale className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex items-center bg-card border border-line rounded-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() => handleUpdateItemQuantity(item.id, -0.5)}
                      aria-label={`Decrease quantity of ${item.name}`}
                      className="px-2 py-1 text-ink-muted hover:text-ink text-xs font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <span className="px-2 py-1 text-xs text-ink tabular-nums font-semibold">
                      {item.quantity}×
                    </span>
                    <button
                      type="button"
                      onClick={() => handleUpdateItemQuantity(item.id, 0.5)}
                      aria-label={`Increase quantity of ${item.name}`}
                      className="px-2 py-1 text-ink-muted hover:text-ink text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    className="p-1.5 text-ink-muted hover:text-danger-text transition cursor-pointer"
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Measured Weight Direct Input Form */}
              {editingItemId === item.id && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line">
                  <span className="text-[11px] text-ink-muted">Measured Weight (g):</span>
                  <input
                    type="number"
                    min="1"
                    value={editGramsVal}
                    onChange={(e) => setEditGramsVal(e.target.value)}
                    className="w-24 bg-card border border-line rounded-lg px-2 py-1 text-xs text-ink tabular-nums focus:outline-none focus:border-accent"
                    placeholder="grams"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyCustomGrams(item.id)}
                    className="px-2.5 py-1 bg-accent hover:bg-accent-hover text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Apply Grams
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingItemId(null)}
                    className="px-2 py-1 text-ink-muted hover:text-ink text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {item.notes && (
                <p className="text-[10px] text-ink-muted italic bg-card px-2 py-1 rounded-lg border border-line/60">
                  Note: {item.notes}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Editable Meal Notes */}
      <div className="kio-card rounded-2xl p-4 space-y-2">
        <label htmlFor="meal-review-notes" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Meal Notes (optional)
        </label>
        <textarea
          id="meal-review-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add context such as home-cooked, less oil, restaurant meal, or post-workout..."
          className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent focus:bg-card transition resize-none"
        />
      </div>

      {/* Collapsible Micronutrients Breakdown (Progressive Disclosure) */}
      <details className="kio-card rounded-2xl overflow-hidden group">
        <summary className="list-none flex items-center justify-between p-4 cursor-pointer select-none hover:bg-subtle/60 transition">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Micronutrients Breakdown
            </h2>
            <span className="text-[11px] text-ink-muted block mt-0.5">
              ICMR / USDA reference estimates for this meal
            </span>
          </div>
          <ChevronDown className="w-4 h-4 text-ink-muted transition-transform group-open:rotate-180" />
        </summary>

        <div className="px-4 pb-4 pt-1 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {[
            { label: 'Iron', val: totals.micronutrients.ironMg ? `${totals.micronutrients.ironMg.toFixed(1)} mg` : '—' },
            { label: 'Calcium', val: totals.micronutrients.calciumMg ? `${Math.round(totals.micronutrients.calciumMg)} mg` : '—' },
            { label: 'Potassium', val: totals.micronutrients.potassiumMg ? `${Math.round(totals.micronutrients.potassiumMg)} mg` : '—' },
            { label: 'Vitamin C', val: totals.micronutrients.vitCMg ? `${Math.round(totals.micronutrients.vitCMg)} mg` : '—' },
            { label: 'Vitamin B12', val: totals.micronutrients.vitB12Mcg ? `${totals.micronutrients.vitB12Mcg.toFixed(1)} mcg` : '—' },
            { label: 'Sodium', val: totals.micronutrients.sodiumMg ? `${Math.round(totals.micronutrients.sodiumMg)} mg` : '—' },
          ].map((micro) => (
            <div key={micro.label} className="bg-subtle p-2.5 rounded-xl border border-line">
              <span className="text-[10px] text-ink-muted block font-medium">{micro.label}</span>
              <span className="text-xs font-bold text-ink tabular-nums">{micro.val}</span>
            </div>
          ))}
        </div>
      </details>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <button
          type="button"
          onClick={() =>
            onSaveAsTemplate({
              ...meal,
              title: title.trim() || meal.title,
              mealType,
              date: mealDate,
              notes: notes.trim(),
              foodItems: items,
              totalCalories: totals.calories,
              totalProtein: totals.protein,
              totalCarbs: totals.carbs,
              totalFat: totals.fat,
              totalFiber: totals.fiber,
              micronutrientsSummary: totals.micronutrients,
            })
          }
          className="w-full sm:w-1/2 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-card border border-line hover:bg-subtle text-ink font-semibold text-xs transition min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <BookmarkPlus className="w-4 h-4 text-accent-text" />
          <span>Save as Template</span>
        </button>

        <button
          type="button"
          onClick={handleSaveChanges}
          disabled={items.length === 0 || hasUnresolvedItems}
          className="w-full sm:w-1/2 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-50 text-white font-semibold text-xs active:scale-[0.98] transition shadow-xs min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Check className="w-4 h-4" />
          <span>Save Changes</span>
        </button>
      </div>

      {/* Native Accessible Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete this meal?"
        description={`Remove "${title || meal.title}" (${totals.calories} kcal) from your diary permanently?`}
        confirmLabel="Delete Meal"
        cancelLabel="Keep"
        destructive
        onConfirm={() => {
          setShowDeleteConfirm(false);
          onDeleteMeal(meal.id);
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      {/* Native Accessible Discard Changes Dialog */}
      <ConfirmDialog
        isOpen={showDiscardModal}
        title="Discard meal changes?"
        description="You have modified food portions or details in this meal. Discarding will revert to the saved record."
        confirmLabel="Discard"
        cancelLabel="Keep Editing"
        destructive
        onConfirm={() => {
          setShowDiscardModal(false);
          onBack();
        }}
        onCancel={() => setShowDiscardModal(false)}
      />
    </div>
  );
};
