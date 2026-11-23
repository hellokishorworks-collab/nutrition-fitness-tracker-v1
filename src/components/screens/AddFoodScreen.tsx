import React, { useState, useEffect } from 'react';
import { MealEntry, MealType, FoodItem, NutritionSource } from '../../types';
import {
  calculateMealWithStrongAi,
  calculateMealTotals,
  COMMON_FOOD_DATABASE,
  FoodCompositionEntry,
  formatKcal,
  formatGrams,
  searchFoodDatabase,
  buildFoodItemFromDatabaseEntry,
  scaleFoodItemByQuantity,
} from '../../utils/nutritionCalculations';
import { NutritionConfidenceBadge } from '../common/NutritionConfidenceBadge';
import {
  Sparkles,
  Search,
  Tag,
  Camera,
  Plus,
  Trash2,
  Check,
  ArrowLeft,
} from 'lucide-react';
import { VoiceMealInput } from '../common/VoiceMealInput';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface AddFoodScreenProps {
  selectedDate: string;
  onSaveMeal: (meal: MealEntry) => void;
  onOpenPhotoReview: (photoSrc: string) => void;
  onOpenScanFood?: () => void;
  onCancel: () => void;
  initialMealType?: MealType;
  initialTab?: 'photo' | 'search' | 'text' | 'label' | 'voice';
}

type SimplifiedAddTab = 'describe' | 'search' | 'label';

function normalizeInitialTab(tab?: 'photo' | 'search' | 'text' | 'label' | 'voice'): SimplifiedAddTab {
  if (tab === 'label') return 'label';
  if (tab === 'voice' || tab === 'text') return 'describe';
  return 'search';
}

export const AddFoodScreen: React.FC<AddFoodScreenProps> = ({
  selectedDate,
  onSaveMeal,
  onOpenPhotoReview,
  onOpenScanFood,
  onCancel,
  initialMealType = 'lunch',
  initialTab = 'search',
}) => {
  const [activeTab, setActiveTab] = useState<SimplifiedAddTab>(() => normalizeInitialTab(initialTab));
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [mealTitle, setMealTitle] = useState('');
  const [naturalText, setNaturalText] = useState('');
  const [parsedItems, setParsedItems] = useState<FoodItem[]>([]);
  const [uncertaintyNotes, setUncertaintyNotes] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisEngine, setAnalysisEngine] = useState<'ai' | 'offline_db' | null>(null);

  // Search tab state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedDbEntry, setSelectedDbEntry] = useState<FoodCompositionEntry | null>(null);
  const [portionMultiplier, setPortionMultiplier] = useState(1);
  const [customWeightGrams, setCustomWeightGrams] = useState<string>('');
  const [targetDate, setTargetDate] = useState<string>(selectedDate);
  const [showDiscardModal, setShowDiscardModal] = useState<boolean>(false);

  // Sync initialMealType or initialTab if changed
  useEffect(() => {
    if (initialMealType) {
      setMealType(initialMealType);
    }
    if (initialTab) {
      setActiveTab(normalizeInitialTab(initialTab));
    }
  }, [initialMealType, initialTab]);

  // Keyboard navigation & Escape key support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showDiscardModal) setShowDiscardModal(false);
        else if (selectedDbEntry) setSelectedDbEntry(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showDiscardModal, selectedDbEntry]);

  const handleAttemptCancel = () => {
    if (parsedItems.length > 0 || naturalText.trim().length > 0 || labelFoodName.trim().length > 0) {
      setShowDiscardModal(true);
    } else {
      onCancel();
    }
  };

  // Nutrition label manual entry state
  const [labelFoodName, setLabelFoodName] = useState('');
  const [labelBrand, setLabelBrand] = useState('');
  const [labelServingDesc, setLabelServingDesc] = useState('1 serving (100g)');
  const [labelGrams, setLabelGrams] = useState('100');
  const [labelKcal, setLabelKcal] = useState('');
  const [labelProtein, setLabelProtein] = useState('');
  const [labelCarbs, setLabelCarbs] = useState('');
  const [labelFat, setLabelFat] = useState('');
  const [labelFiber, setLabelFiber] = useState('');
  const [labelSodium, setLabelSodium] = useState('');
  const [labelIron, setLabelIron] = useState('');
  const [labelCalcium, setLabelCalcium] = useState('');

  // Natural language prompts with authentic Nepali & balanced meal examples
  const samplePrompts = [
    'Traditional Dal Bhat Tarkari with yellow dal, 1.5 bowls of rice, and aloo saag',
    'Two rotis with a bowl of chicken curry, tomato achar, and 1 tsp ghee',
    'Chiura with chana tarkari and roasted bhatmas',
    'A plate of steamed chicken momo with achar and black tea without sugar',
    'Two boiled eggs, two slices of bread, a banana, and a cup of milk tea',
    '200g cooked rice with 1 bowl kalo dal, cauli aloo, and saag',
    'One bowl of kwati soup with two whole wheat rotis',
    'A bowl of cooked oats with milk, an apple, and a handful of badam',
  ];

  // 1. Natural Language & Voice Text Parse Handler (AI + Verified DB grounding with deterministic offline fallback)
  const handleParseText = async (textToParse: string, isFromVoice = false) => {
    if (!textToParse.trim()) return;
    setIsAnalyzing(true);
    try {
      const result = await calculateMealWithStrongAi(textToParse, mealType);
      const itemsWithSource = isFromVoice
        ? result.items.map((item) => ({
            ...item,
            source: item.source === 'measured' ? 'measured' : ('voice_entry' as NutritionSource),
          }))
        : result.items;
      setParsedItems(itemsWithSource);
      setUncertaintyNotes(result.uncertaintyNotes);
      setAnalysisEngine(result.isAiComputed ? 'ai' : 'offline_db');
      if (!mealTitle) {
        setMealTitle(
          result.mealTitle || textToParse.slice(0, 36) + (textToParse.length > 36 ? '...' : '')
        );
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 2. Add from verified DB search (preserves all scaled micronutrients & provenance)
  const handleAddFromDb = () => {
    if (!selectedDbEntry) return;

    let grams = selectedDbEntry.grams * portionMultiplier;
    let isWeightMeasured = false;

    if (customWeightGrams && Number(customWeightGrams) > 0) {
      grams = Number(customWeightGrams);
      isWeightMeasured = true;
    }

    const newItem = buildFoodItemFromDatabaseEntry(selectedDbEntry, {
      grams,
      quantity: isWeightMeasured ? Math.round((grams / selectedDbEntry.grams) * 100) / 100 : portionMultiplier,
      unit: isWeightMeasured ? 'grams' : selectedDbEntry.defaultPortion,
      portionDescription: isWeightMeasured
        ? `${grams}g (weighed)`
        : `${portionMultiplier !== 1 ? `${portionMultiplier}x ` : ''}${selectedDbEntry.defaultPortion} (~${Math.round(grams)}g)`,
      source: isWeightMeasured ? 'measured' : 'verified_db',
      confidence: isWeightMeasured ? 'high' : 'medium',
      includeNepaliName: true,
    });

    setParsedItems([...parsedItems, newItem]);
    if (!mealTitle) {
      setMealTitle(newItem.name);
    }
    setSelectedDbEntry(null);
    setPortionMultiplier(1);
    setCustomWeightGrams('');
  };

  // 3. Add from Nutrition Label
  const handleAddFromLabel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!labelFoodName.trim() || !labelKcal) return;

    const parsedGrams = Number(labelGrams) || 100;
    const newItem: FoodItem = {
      id: 'lbl_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      name: labelFoodName.trim() + (labelBrand.trim() ? ` (${labelBrand.trim()})` : ''),
      portionDescription: labelServingDesc || `${parsedGrams}g`,
      quantity: 1,
      unit: 'serving',
      gramsEstimated: parsedGrams,
      calories: Number(labelKcal),
      protein: Number(labelProtein) || 0,
      carbs: Number(labelCarbs) || 0,
      fat: Number(labelFat) || 0,
      fiber: Number(labelFiber) || 0,
      micronutrients: {
        sodiumMg: labelSodium ? Number(labelSodium) : undefined,
        ironMg: labelIron ? Number(labelIron) : undefined,
        calciumMg: labelCalcium ? Number(labelCalcium) : undefined,
      },
      confidence: 'high',
      source: 'label',
    };

    setParsedItems([...parsedItems, newItem]);
    if (!mealTitle) {
      setMealTitle(newItem.name);
    }

    // Reset label fields
    setLabelFoodName('');
    setLabelBrand('');
    setLabelKcal('');
    setLabelProtein('');
    setLabelCarbs('');
    setLabelFat('');
    setLabelFiber('');
    setLabelSodium('');
    setLabelIron('');
    setLabelCalcium('');
  };

  // Remove Item
  const handleRemoveItem = (id: string) => {
    setParsedItems(parsedItems.filter((i) => i.id !== id));
  };

  // Adjust item quantity (scales both macros AND micronutrients)
  const handleItemQuantityChange = (id: string, newQty: number) => {
    if (newQty <= 0) {
      handleRemoveItem(id);
      return;
    }
    setParsedItems(
      parsedItems.map((item) => (item.id === id ? scaleFoodItemByQuantity(item, newQty) : item))
    );
  };

  const totals = calculateMealTotals(parsedItems);

  // Commit Meal
  const handleSaveMealCommit = () => {
    if (parsedItems.length === 0) return;
    const finalMeal: MealEntry = {
      id: 'meal_' + Date.now().toString(36),
      userId: 'user_active',
      date: targetDate,
      mealType,
      title: mealTitle.trim() || `${mealType.charAt(0).toUpperCase() + mealType.slice(1)} Entry`,
      foodItems: parsedItems,
      totalCalories: totals.calories,
      totalProtein: totals.protein,
      totalCarbs: totals.carbs,
      totalFat: totals.fat,
      totalFiber: totals.fiber,
      micronutrientsSummary: totals.micronutrients,
      ...(uncertaintyNotes.length > 0 ? { uncertaintyNotes } : {}),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    onSaveMeal(finalMeal);
  };

  // Filtered DB search results with category support
  const filteredDbFoods = searchFoodDatabase(searchQuery, selectedCategory);

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-safe-nav">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-4 gap-2">
        <button
          type="button"
          onClick={handleAttemptCancel}
          aria-label="Back to dashboard"
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-ink-muted hover:text-ink transition rounded-xl min-h-[42px] focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 stroke-[1.85]" />
          <span>Back</span>
        </button>

        <h1 className="font-serif-display text-lg font-bold text-ink">Log Food</h1>

        {onOpenScanFood ? (
          <button
            type="button"
            onClick={onOpenScanFood}
            aria-label="Scan food with camera"
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full kio-cta-primary min-h-[40px] cursor-pointer focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
          >
            <Camera className="w-3.5 h-3.5 stroke-[2]" />
            <span>Scan</span>
          </button>
        ) : (
          <div className="w-12" />
        )}
      </div>

      {/* Streamlined 3-Mode Tab Bar (spacious on 360px mobile screens) */}
      <div className="grid grid-cols-3 gap-1 p-1 kio-card rounded-2xl mb-4" role="tablist" aria-label="Food entry method">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'describe'}
          onClick={() => setActiveTab('describe')}
          className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium rounded-lg transition cursor-pointer ${
            activeTab === 'describe'
              ? 'bg-accent text-white shadow-xs font-semibold'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0 stroke-[1.85]" />
          <span>Describe &amp; Voice</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'search'}
          onClick={() => setActiveTab('search')}
          className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium rounded-lg transition cursor-pointer ${
            activeTab === 'search'
              ? 'bg-accent text-white shadow-xs font-semibold'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Search className="w-3.5 h-3.5 shrink-0 stroke-[1.85]" />
          <span>Search Foods</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'label'}
          onClick={() => setActiveTab('label')}
          className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium rounded-lg transition cursor-pointer ${
            activeTab === 'label'
              ? 'bg-accent text-white shadow-xs font-semibold'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Tag className="w-3.5 h-3.5 shrink-0 stroke-[1.85]" />
          <span>Label</span>
        </button>
      </div>

      {/* Meal Category & Date */}
      <div className="bg-card border border-line rounded-2xl p-3.5 mb-4 space-y-2.5 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
            Meal &amp; Date
          </span>
          <label className="flex items-center gap-1.5 text-[11px] text-ink-muted bg-subtle px-2.5 py-1 rounded-lg border border-line">
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              aria-label="Meal log date"
              className="bg-transparent text-accent-text font-semibold text-[11px] focus:outline-hidden cursor-pointer"
            />
          </label>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={mealType === t}
              onClick={() => setMealType(t)}
              className={`py-2 text-xs font-medium rounded-xl capitalize transition cursor-pointer ${
                mealType === t
                  ? 'bg-accent-soft border border-accent text-accent-text font-semibold'
                  : 'bg-subtle border border-line text-ink-muted hover:text-ink'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* MODE 1: Unified Describe & Voice Entry */}
      {activeTab === 'describe' && (
        <div className="space-y-4 mb-6">
          <VoiceMealInput
            onConvert={(spokenText) => {
              setNaturalText(spokenText);
              handleParseText(spokenText, false);
            }}
            isConverting={isAnalyzing}
            initialText={naturalText}
          />
        </div>
      )}

      {/* MODE 2: Food Database Search & Picker */}
      {activeTab === 'search' && (
        <div className="space-y-4 mb-6">
          <div className="kio-card rounded-2xl p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Dal Bhat, Roti, Chiura, Chana, Bhatmas, Momo, Eggs..."
                className="w-full bg-subtle border border-line rounded-xl pl-9 pr-3.5 py-2.5 text-xs md:text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent focus:bg-card transition"
              />
            </div>

            {/* Category Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] scrollbar-none">
              {[
                { id: 'all', label: 'All' },
                { id: 'staple', label: 'Staples & Grains' },
                { id: 'dal_lentils', label: 'Dal & Legumes' },
                { id: 'vegetable', label: 'Vegetables & Saag' },
                { id: 'meat_protein', label: 'Meat & Eggs' },
                { id: 'dairy', label: 'Dairy & Dahi' },
                { id: 'snack', label: 'Momo & Snacks' },
                { id: 'beverage', label: 'Tea & Drinks' },
                { id: 'fat_condiment', label: 'Ghee & Achar' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-2.5 py-1 rounded-lg shrink-0 whitespace-nowrap font-medium transition cursor-pointer ${
                    selectedCategory === cat.id
                      ? 'bg-accent text-white font-semibold'
                      : 'bg-subtle border border-line text-ink-muted hover:text-ink'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Selected item configurator */}
            {selectedDbEntry && (
              <div className="bg-accent-soft border border-accent/25 rounded-xl p-3.5 space-y-3 animate-fade-in">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-semibold text-ink block">
                      {selectedDbEntry.name} {selectedDbEntry.nepaliName && `(${selectedDbEntry.nepaliName})`}
                    </span>
                    <span className="text-[11px] text-accent-text">
                      Default: {selectedDbEntry.defaultPortion} (~{selectedDbEntry.grams}g)
                    </span>
                  </div>
                  <span className="text-xs font-bold text-accent-text tabular-nums">
                    ~{Math.round(
                      selectedDbEntry.kcal *
                        (customWeightGrams && Number(customWeightGrams) > 0
                          ? Number(customWeightGrams) / selectedDbEntry.grams
                          : portionMultiplier)
                    )} kcal
                  </span>
                </div>

                {/* Portion controls */}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-accent/20">
                  <div>
                    <label className="block text-[10px] text-ink-muted mb-1">
                      Serving Multiplier:
                    </label>
                    <div className="flex items-center bg-card border border-line rounded-lg overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setPortionMultiplier(Math.max(0.5, portionMultiplier - 0.5))}
                        className="px-3 py-1 text-ink-muted hover:text-ink text-xs font-bold cursor-pointer"
                      >
                        −
                      </button>
                      <span className="flex-1 text-center text-xs text-ink tabular-nums font-semibold">
                        {portionMultiplier}×
                      </span>
                      <button
                        type="button"
                        onClick={() => setPortionMultiplier(portionMultiplier + 0.5)}
                        className="px-3 py-1 text-ink-muted hover:text-ink text-xs font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] text-ink-muted mb-1">
                      Custom Measured Weight (g):
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="e.g. 150"
                      value={customWeightGrams}
                      onChange={(e) => setCustomWeightGrams(e.target.value)}
                      className="w-full bg-card border border-line rounded-lg px-2.5 py-1 text-xs text-ink tabular-nums focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedDbEntry(null)}
                    className="px-3 py-1.5 text-xs text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddFromDb}
                    className="px-4 py-1.5 bg-accent hover:bg-accent-hover text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer"
                  >
                    Add to Meal
                  </button>
                </div>
              </div>
            )}

            {/* Search Results List (semantic button rows) */}
            <div className="max-h-60 overflow-y-auto divide-y divide-line pt-1">
              {filteredDbFoods.map((food) => (
                <button
                  key={food.id}
                  type="button"
                  onClick={() => setSelectedDbEntry(food)}
                  className="w-full text-left py-2.5 px-2.5 hover:bg-subtle rounded-xl flex items-center justify-between cursor-pointer transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <div className="min-w-0 pr-2">
                    <span className="text-xs font-semibold text-ink block truncate">
                      {food.name} {food.nepaliName && <span className="text-ink-muted font-normal">({food.nepaliName})</span>}
                    </span>
                    <span className="text-[11px] text-ink-muted block">
                      {food.defaultPortion} · {food.grams}g
                    </span>
                  </div>
                  <span className="text-xs font-bold text-accent-text tabular-nums shrink-0">
                    {food.kcal} kcal
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: Manual Nutrition Label Entry */}
      {activeTab === 'label' && (
        <form onSubmit={handleAddFromLabel} className="space-y-4 mb-6">
          <div className="kio-card rounded-2xl p-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Food / Product Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Wai Wai Noodles, Greek Yogurt"
                  value={labelFoodName}
                  onChange={(e) => setLabelFoodName(e.target.value)}
                  className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs md:text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent focus:bg-card"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Brand (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., CG Foods, Amul, DDC"
                  value={labelBrand}
                  onChange={(e) => setLabelBrand(e.target.value)}
                  className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs md:text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent focus:bg-card"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-ink-muted mb-1">
                  Serving Description
                </label>
                <input
                  type="text"
                  placeholder="1 pack (75g)"
                  value={labelServingDesc}
                  onChange={(e) => setLabelServingDesc(e.target.value)}
                  className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent focus:bg-card"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-ink-muted mb-1">
                  Weight (Grams)
                </label>
                <input
                  type="number"
                  min="1"
                  placeholder="100"
                  value={labelGrams}
                  onChange={(e) => setLabelGrams(e.target.value)}
                  className="w-full bg-subtle border border-line rounded-xl px-3 py-2 text-xs text-ink tabular-nums focus:outline-none focus:border-accent focus:bg-card"
                />
              </div>
            </div>

            {/* Core Nutrition Facts */}
            <div className="pt-2 border-t border-line">
              <span className="block text-[10px] uppercase font-bold text-ink-muted mb-2">
                Nutrients per Serving
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[10px] text-ink-muted mb-0.5">Calories (kcal) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    placeholder="350"
                    value={labelKcal}
                    onChange={(e) => setLabelKcal(e.target.value)}
                    className="w-full bg-subtle border border-line rounded-lg px-2.5 py-1.5 text-xs text-ink tabular-nums focus:outline-none focus:border-accent focus:bg-card"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-ink-muted mb-0.5">Protein (g)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="8.5"
                    value={labelProtein}
                    onChange={(e) => setLabelProtein(e.target.value)}
                    className="w-full bg-subtle border border-line rounded-lg px-2.5 py-1.5 text-xs text-ink tabular-nums focus:outline-none focus:border-accent focus:bg-card"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-ink-muted mb-0.5">Carbs (g)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="45.0"
                    value={labelCarbs}
                    onChange={(e) => setLabelCarbs(e.target.value)}
                    className="w-full bg-subtle border border-line rounded-lg px-2.5 py-1.5 text-xs text-ink tabular-nums focus:outline-none focus:border-accent focus:bg-card"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-ink-muted mb-0.5">Fat (g)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="12.0"
                    value={labelFat}
                    onChange={(e) => setLabelFat(e.target.value)}
                    className="w-full bg-subtle border border-line rounded-lg px-2.5 py-1.5 text-xs text-ink tabular-nums focus:outline-none focus:border-accent focus:bg-card"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-2.5">
                <div>
                  <label className="block text-[10px] text-ink-muted mb-0.5">Fiber (g)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="2.5"
                    value={labelFiber}
                    onChange={(e) => setLabelFiber(e.target.value)}
                    className="w-full bg-subtle border border-line rounded-lg px-2.5 py-1.5 text-xs text-ink tabular-nums focus:outline-none focus:border-accent focus:bg-card"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-ink-muted mb-0.5">Sodium (mg)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="650"
                    value={labelSodium}
                    onChange={(e) => setLabelSodium(e.target.value)}
                    className="w-full bg-subtle border border-line rounded-lg px-2.5 py-1.5 text-xs text-ink tabular-nums focus:outline-none focus:border-accent focus:bg-card"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-ink-muted mb-0.5">Iron (mg)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="1.8"
                    value={labelIron}
                    onChange={(e) => setLabelIron(e.target.value)}
                    className="w-full bg-subtle border border-line rounded-lg px-2.5 py-1.5 text-xs text-ink tabular-nums focus:outline-none focus:border-accent focus:bg-card"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-ink-muted mb-0.5">Calcium (mg)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="50"
                    value={labelCalcium}
                    onChange={(e) => setLabelCalcium(e.target.value)}
                    className="w-full bg-subtle border border-line rounded-lg px-2.5 py-1.5 text-xs text-ink tabular-nums focus:outline-none focus:border-accent focus:bg-card"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-white font-semibold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs min-h-[44px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Verified Label Item to Meal</span>
            </button>
          </div>
        </form>
      )}

      {/* Draft Items in Current Meal */}
      {parsedItems.length > 0 && (
        <div className="kio-card rounded-2xl p-4 md:p-5 mb-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Draft Meal Components ({parsedItems.length})
                </span>
                {analysisEngine && (
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      analysisEngine === 'ai'
                        ? 'bg-accent-soft text-accent-text border-accent/25'
                        : 'bg-accent-soft text-accent-text border-accent/25'
                    }`}
                  >
                    {analysisEngine === 'ai' ? 'AI + Verified DB Grounded' : 'Offline Verified DB'}
                  </span>
                )}
              </div>
              <input
                type="text"
                value={mealTitle}
                onChange={(e) => setMealTitle(e.target.value)}
                placeholder="Give this meal a name (e.g. Lunch Dal Bhat)"
                className="text-sm font-semibold text-ink bg-transparent border-b border-dashed border-line focus:outline-none focus:border-accent mt-1 w-full max-w-xs"
              />
            </div>
            <div className="text-right shrink-0">
              <span className="text-base font-bold text-ink tabular-nums">
                ~{totals.calories} kcal
              </span>
              <span className="text-[11px] text-ink-muted block tabular-nums">
                P: {totals.protein}g · C: {totals.carbs}g · F: {totals.fat}g
              </span>
            </div>
          </div>

          {/* List of items */}
          <div className="space-y-2">
            {parsedItems.map((item) => (
              <div
                key={item.id}
                className={`border rounded-xl p-3 flex items-center justify-between gap-3 ${
                  item.isAmbiguous
                    ? 'bg-warn-soft border-warn-line'
                    : 'bg-subtle border-line'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-semibold text-ink truncate">
                      {item.name}
                    </span>
                    <span className="text-[10px] text-ink-muted font-mono">
                      ({item.gramsEstimated || 100}g)
                    </span>
                    <NutritionConfidenceBadge item={item} compact />
                  </div>
                  <p className="text-[11px] text-ink-muted truncate mt-0.5">
                    {item.portionDescription}
                  </p>
                  <p className="text-[11px] text-ink-muted tabular-nums mt-0.5">
                    ~{item.calories} kcal · P: {item.protein}g · C: {item.carbs}g · F: {item.fat}g · Fib: {item.fiber}g
                  </p>
                </div>

                {/* Quantity steppers */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="flex items-center bg-card border border-line rounded-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() => handleItemQuantityChange(item.id, Math.max(0.5, item.quantity - 0.5))}
                      className="px-2 py-1 text-ink-muted hover:text-ink text-xs font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <span className="px-2 py-1 text-xs text-ink tabular-nums font-semibold">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleItemQuantityChange(item.id, item.quantity + 0.5)}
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
            ))}
          </div>

          {/* Uncertainty & Assumptions Notice */}
          {uncertaintyNotes.length > 0 && (
            <div className="bg-warn-soft rounded-xl p-2.5 text-[11px] text-warn-text border border-warn-line space-y-0.5">
              <span className="font-semibold block mb-0.5">Estimation Notes &amp; Assumptions:</span>
              {uncertaintyNotes.map((note, i) => (
                <p key={i}>• {note}</p>
              ))}
            </div>
          )}

          {/* Save Action */}
          <button
            type="button"
            onClick={handleSaveMealCommit}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-accent hover:bg-accent-hover text-white font-semibold text-xs active:scale-[0.98] transition shadow-xs min-h-[44px] cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Save {mealType.toUpperCase()} to Diary ({totals.calories} kcal)</span>
          </button>
        </div>
      )}

      {/* Native Accessible Discard Warning Dialog */}
      <ConfirmDialog
        isOpen={showDiscardModal}
        title="Discard unsaved meal?"
        description={`You have ${
          parsedItems.length > 0 ? `${parsedItems.length} draft item(s)` : 'unsaved notes'
        } that haven't been logged to your diary yet.`}
        confirmLabel="Discard"
        cancelLabel="Keep Editing"
        destructive
        onConfirm={() => {
          setShowDiscardModal(false);
          onCancel();
        }}
        onCancel={() => setShowDiscardModal(false)}
      />
    </div>
  );
};
