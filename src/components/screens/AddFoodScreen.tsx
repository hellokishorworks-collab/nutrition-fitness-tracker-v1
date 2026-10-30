import React, { useState, useEffect } from 'react';
import { MealEntry, MealType, FoodItem, NutritionSource } from '../../types';
import {
  parseNaturalLanguageMeal,
  calculateMealTotals,
  COMMON_FOOD_DATABASE,
  FoodCompositionEntry,
  formatKcal,
  formatGrams,
  searchFoodDatabase,
} from '../../utils/nutritionCalculations';
import { optimizeFoodImage } from '../../utils/imageOptimizer';
import {
  Sparkles,
  Search,
  Tag,
  Camera,
  Plus,
  Trash2,
  AlertTriangle,
  Check,
  ArrowLeft,
  Send,
  BookOpen,
  Info,
  Scale,
  RefreshCw,
  Mic,
} from 'lucide-react';
import { VoiceMealInput } from '../common/VoiceMealInput';

interface AddFoodScreenProps {
  selectedDate: string;
  onSaveMeal: (meal: MealEntry) => void;
  onOpenPhotoReview: (photoSrc: string) => void;
  onCancel: () => void;
  initialMealType?: MealType;
  initialTab?: 'photo' | 'search' | 'text' | 'label' | 'voice';
}

export const AddFoodScreen: React.FC<AddFoodScreenProps> = ({
  selectedDate,
  onSaveMeal,
  onOpenPhotoReview,
  onCancel,
  initialMealType = 'lunch',
  initialTab = 'search',
}) => {
  const [activeTab, setActiveTab] = useState<'voice' | 'text' | 'search' | 'label' | 'photo'>(initialTab);
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [mealTitle, setMealTitle] = useState('');
  const [naturalText, setNaturalText] = useState('');
  const [parsedItems, setParsedItems] = useState<FoodItem[]>([]);
  const [uncertaintyNotes, setUncertaintyNotes] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Search tab state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedDbEntry, setSelectedDbEntry] = useState<FoodCompositionEntry | null>(null);
  const [portionMultiplier, setPortionMultiplier] = useState(1);
  const [customWeightGrams, setCustomWeightGrams] = useState<string>('');
  const [targetDate, setTargetDate] = useState<string>(selectedDate);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState<boolean>(false);
  const [compressionInfo, setCompressionInfo] = useState<string | null>(null);
  const [showDiscardModal, setShowDiscardModal] = useState<boolean>(false);

  // Sync initialMealType or initialTab if changed
  useEffect(() => {
    if (initialMealType) {
      setMealType(initialMealType);
    }
    if (initialTab) {
      setActiveTab(initialTab);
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

  // 1. Natural Language & Voice Text Parse Handler
  const handleParseText = (textToParse: string, isFromVoice = false) => {
    if (!textToParse.trim()) return;
    setIsAnalyzing(true);
    setTimeout(() => {
      const result = parseNaturalLanguageMeal(textToParse);
      const itemsWithSource = isFromVoice
        ? result.items.map((item) => ({ ...item, source: 'voice_entry' as NutritionSource }))
        : result.items;
      setParsedItems(itemsWithSource);
      setUncertaintyNotes(result.uncertaintyNotes);
      if (!mealTitle) {
        setMealTitle(textToParse.slice(0, 36) + (textToParse.length > 36 ? '...' : ''));
      }
      setIsAnalyzing(false);
    }, 200);
  };

  // 2. Add from verified DB search
  const handleAddFromDb = () => {
    if (!selectedDbEntry) return;

    let grams = selectedDbEntry.grams * portionMultiplier;
    let isWeightMeasured = false;

    if (customWeightGrams && Number(customWeightGrams) > 0) {
      grams = Number(customWeightGrams);
      isWeightMeasured = true;
    }

    const ratio = grams / selectedDbEntry.grams;

    const newItem: FoodItem = {
      id: 'db_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      name: selectedDbEntry.name + (selectedDbEntry.nepaliName ? ` (${selectedDbEntry.nepaliName})` : ''),
      portionDescription: isWeightMeasured
        ? `${grams}g (weighed)`
        : `${portionMultiplier !== 1 ? `${portionMultiplier}x ` : ''}${selectedDbEntry.defaultPortion} (~${grams}g)`,
      quantity: portionMultiplier,
      unit: selectedDbEntry.defaultPortion,
      gramsEstimated: grams,
      calories: Math.round(selectedDbEntry.kcal * ratio),
      protein: Math.round(selectedDbEntry.p * ratio * 10) / 10,
      carbs: Math.round(selectedDbEntry.c * ratio * 10) / 10,
      fat: Math.round(selectedDbEntry.f * ratio * 10) / 10,
      fiber: Math.round(selectedDbEntry.fib * ratio * 10) / 10,
      confidence: isWeightMeasured ? 'high' : 'medium',
      source: isWeightMeasured ? 'measured' : 'verified_db',
    };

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

  // Adjust item quantity
  const handleItemQuantityChange = (id: string, newQty: number) => {
    if (newQty <= 0) {
      handleRemoveItem(id);
      return;
    }
    setParsedItems(
      parsedItems.map((item) => {
        if (item.id === id) {
          const ratio = newQty / item.quantity;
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

  // Photo Select & Client-Side Compression Optimization
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    setCompressionInfo(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setPhotoError('Please select a valid image file (JPG, PNG, WebP).');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setPhotoError('Selected image exceeds the 15MB file limit. Please select a smaller photo.');
      return;
    }

    setIsCompressingPhoto(true);
    try {
      const optimized = await optimizeFoodImage(file, 1280, 0.82);
      setCompressionInfo(
        `Optimized: ${optimized.originalSizeKb}KB → ${optimized.compressedSizeKb}KB (${optimized.savingsPercent}% savings)`
      );
      setTimeout(() => {
        setIsCompressingPhoto(false);
        onOpenPhotoReview(optimized.dataUrl);
      }, 300);
    } catch (err: unknown) {
      setIsCompressingPhoto(false);
      const msg = err instanceof Error ? err.message : 'Could not process photo.';
      setPhotoError(msg);
    }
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
    <div className="max-w-2xl mx-auto px-4 py-4 pb-28">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={handleAttemptCancel}
          aria-label="Back to dashboard"
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#777777] hover:text-[#171717] transition rounded-xl min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#19B58A] focus-visible:outline-none cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <h2 className="text-base font-semibold text-[#171717]">Log Food &amp; Nutrition</h2>
        <div className="w-12" />
      </div>

      {/* 5 Mode Tabs */}
      <div className="grid grid-cols-5 gap-1 p-1 bg-white border border-[#EAEAE7] rounded-xl mb-5 shadow-2xs">
        <button
          onClick={() => setActiveTab('voice')}
          className={`flex items-center justify-center gap-1 py-2 text-xs font-medium rounded-lg transition cursor-pointer ${
            activeTab === 'voice'
              ? 'bg-[#0B8062] text-white shadow-xs font-semibold'
              : 'text-[#6B6B6B] hover:text-[#171717]'
          }`}
        >
          <Mic className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Voice Entry</span>
          <span className="sm:hidden">Voice</span>
        </button>
        <button
          onClick={() => setActiveTab('search')}
          className={`flex items-center justify-center gap-1 py-2 text-xs font-medium rounded-lg transition cursor-pointer ${
            activeTab === 'search'
              ? 'bg-[#0B8062] text-white shadow-xs font-semibold'
              : 'text-[#6B6B6B] hover:text-[#171717]'
          }`}
        >
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Search DB</span>
          <span className="sm:hidden">Search</span>
        </button>
        <button
          onClick={() => setActiveTab('text')}
          className={`flex items-center justify-center gap-1 py-2 text-xs font-medium rounded-lg transition cursor-pointer ${
            activeTab === 'text'
              ? 'bg-[#0B8062] text-white shadow-xs font-semibold'
              : 'text-[#6B6B6B] hover:text-[#171717]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Text Log</span>
          <span className="sm:hidden">Text</span>
        </button>
        <button
          onClick={() => setActiveTab('photo')}
          className={`flex items-center justify-center gap-1 py-2 text-xs font-medium rounded-lg transition cursor-pointer ${
            activeTab === 'photo'
              ? 'bg-[#0B8062] text-white shadow-xs font-semibold'
              : 'text-[#6B6B6B] hover:text-[#171717]'
          }`}
        >
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Photo Scan</span>
          <span className="sm:hidden">Photo</span>
        </button>
        <button
          onClick={() => setActiveTab('label')}
          className={`flex items-center justify-center gap-1 py-2 text-xs font-medium rounded-lg transition cursor-pointer ${
            activeTab === 'label'
              ? 'bg-[#0B8062] text-white shadow-xs font-semibold'
              : 'text-[#6B6B6B] hover:text-[#171717]'
          }`}
        >
          <Tag className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Nutrition Label</span>
          <span className="sm:hidden">Label</span>
        </button>
      </div>

      {/* Meal Category & Title */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 mb-5 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wider">
            Meal Category
          </label>
          <div className="flex items-center gap-1.5 text-[11px] text-[#6B6B6B] bg-[#F5F5F3] px-2 py-1 rounded-lg border border-[#EAEAE7]">
            <span>Log Date:</span>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="bg-transparent text-[#0B8062] font-semibold text-[11px] focus:outline-hidden cursor-pointer"
            />
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((t) => (
            <button
              key={t}
              onClick={() => setMealType(t)}
              className={`py-2 text-xs font-medium rounded-xl capitalize transition cursor-pointer ${
                mealType === t
                  ? 'bg-[#E4F6EF] border border-[#0B8062] text-[#0B8062] font-semibold'
                  : 'bg-[#F5F5F3] border border-[#EAEAE7] text-[#6B6B6B] hover:text-[#171717]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* MODE 0: Voice Entry with Real-time Speech-to-Text & Instant "Press Entry" Button */}
      {activeTab === 'voice' && (
        <div className="space-y-4 mb-6">
          <VoiceMealInput
            onConvert={(spokenText) => {
              setNaturalText(spokenText);
              handleParseText(spokenText, true);
            }}
            isConverting={isAnalyzing}
            initialText={naturalText}
          />
        </div>
      )}

      {/* MODE 1: Natural Language Text Entry */}
      {activeTab === 'text' && (
        <div className="space-y-4 mb-6">
          <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-semibold text-[#171717]">
                Describe what you ate in natural language:
              </label>
              <button
                type="button"
                onClick={() => setActiveTab('voice')}
                className="flex items-center gap-1 text-[11px] font-semibold text-[#0B8062] hover:text-[#096e54] bg-[#E4F6EF] px-2 py-0.5 rounded-lg border border-[#0B8062]/20 transition cursor-pointer"
              >
                <Mic className="w-3 h-3 text-[#0B8062]" />
                <span>Switch to Voice</span>
              </button>
            </div>
            <div className="relative">
              <textarea
                value={naturalText}
                onChange={(e) => setNaturalText(e.target.value)}
                placeholder="e.g., I had two eggs, two slices of bread, a banana, and a cup of milk tea."
                rows={3}
                className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl p-3 text-xs md:text-sm text-[#171717] placeholder-[#6B6B6B]/60 focus:outline-hidden focus:border-[#0B8062] leading-relaxed"
              />
              <button
                onClick={() => handleParseText(naturalText)}
                disabled={!naturalText.trim() || isAnalyzing}
                className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0B8062] hover:bg-[#096e54] disabled:opacity-50 text-white font-semibold text-xs transition cursor-pointer shadow-xs min-h-[44px]"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isAnalyzing ? 'Analyzing South Asian foods...' : 'Estimate Nutrition Breakdown'}</span>
              </button>
            </div>

            {/* Quick Prompt Examples */}
            <div className="mt-4 pt-3 border-t border-[#EAEAE7]">
              <span className="text-[11px] text-[#777777] uppercase tracking-wider block mb-2 font-semibold">
                Tap an example to try:
              </span>
              <div className="flex flex-col gap-1.5">
                {samplePrompts.map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setNaturalText(p);
                      handleParseText(p);
                    }}
                    className="text-left text-xs text-[#777777] hover:text-[#19B58A] hover:bg-[#F5F5F3] p-1.5 rounded-lg transition cursor-pointer"
                  >
                    "{p}"
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: Food Database Search & Picker */}
      {activeTab === 'search' && (
        <div className="space-y-4 mb-6">
          <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
            <div className="relative">
              <Search className="w-4 h-4 text-[#777777] absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Dal Bhat, Roti, Chiura, Chana, Bhatmas, Momo, Eggs..."
                className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl pl-9 pr-3.5 py-2.5 text-xs md:text-sm text-[#171717] placeholder-[#999999] focus:outline-none focus:border-[#19B58A]"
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
                      ? 'bg-[#19B58A] text-white font-semibold'
                      : 'bg-[#F5F5F3] border border-[#EAEAE7] text-[#777777] hover:text-[#171717]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Selected item configurator */}
            {selectedDbEntry && (
              <div className="bg-[#E4F6EF]/60 border border-[#19B58A]/30 rounded-xl p-3.5 space-y-3 animate-fade-in">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-semibold text-[#171717] block">
                      {selectedDbEntry.name} {selectedDbEntry.nepaliName && `(${selectedDbEntry.nepaliName})`}
                    </span>
                    <span className="text-[11px] text-[#19B58A]">
                      Default: {selectedDbEntry.defaultPortion} (~{selectedDbEntry.grams}g)
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#19B58A] tabular-nums">
                    ~{Math.round(selectedDbEntry.kcal * portionMultiplier)} kcal
                  </span>
                </div>

                {/* Portion controls */}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#19B58A]/20">
                  <div>
                    <label className="block text-[10px] text-[#777777] mb-1">
                      Serving Multiplier:
                    </label>
                    <div className="flex items-center bg-white border border-[#EAEAE7] rounded-lg overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setPortionMultiplier(Math.max(0.5, portionMultiplier - 0.5))}
                        className="px-3 py-1 text-[#777777] hover:text-[#171717] text-xs font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="flex-1 text-center text-xs text-[#171717] tabular-nums font-semibold">
                        {portionMultiplier}x
                      </span>
                      <button
                        type="button"
                        onClick={() => setPortionMultiplier(portionMultiplier + 0.5)}
                        className="px-3 py-1 text-[#777777] hover:text-[#171717] text-xs font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#777777] mb-1">
                      Custom Measured Weight (g):
                    </label>
                    <input
                      type="number"
                      placeholder="e.g. 150"
                      value={customWeightGrams}
                      onChange={(e) => setCustomWeightGrams(e.target.value)}
                      className="w-full bg-white border border-[#EAEAE7] rounded-lg px-2.5 py-1 text-xs text-[#171717] tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedDbEntry(null)}
                    className="px-3 py-1.5 text-xs text-[#777777] hover:text-[#171717] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddFromDb}
                    className="px-4 py-1.5 bg-[#19B58A] hover:bg-[#159a75] text-white text-xs font-semibold rounded-lg shadow-sm cursor-pointer"
                  >
                    Add to Meal
                  </button>
                </div>
              </div>
            )}

            {/* Search Results List */}
            <div className="max-h-60 overflow-y-auto divide-y divide-[#EAEAE7] pt-1">
              {filteredDbFoods.map((food) => (
                <div
                  key={food.id}
                  onClick={() => setSelectedDbEntry(food)}
                  className="py-2 px-2 hover:bg-[#F5F5F3] rounded-lg flex items-center justify-between cursor-pointer transition"
                >
                  <div>
                    <span className="text-xs font-medium text-[#171717] block">
                      {food.name} {food.nepaliName && <span className="text-[#777777]">({food.nepaliName})</span>}
                    </span>
                    <span className="text-[11px] text-[#777777]">
                      {food.defaultPortion} · {food.grams}g
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[#171717] tabular-nums">
                    {food.kcal} kcal
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: Manual Nutrition Label Entry */}
      {activeTab === 'label' && (
        <form onSubmit={handleAddFromLabel} className="space-y-4 mb-6">
          <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 space-y-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-1">
                Food / Product Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Wai Wai Noodles, Amul Paneer, Greek Yogurt"
                value={labelFoodName}
                onChange={(e) => setLabelFoodName(e.target.value)}
                className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2 text-xs md:text-sm text-[#171717] placeholder-[#999999] focus:outline-none focus:border-[#19B58A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#777777] mb-1">
                  Serving Description
                </label>
                <input
                  type="text"
                  placeholder="1 pack (75g)"
                  value={labelServingDesc}
                  onChange={(e) => setLabelServingDesc(e.target.value)}
                  className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2 text-xs text-[#171717]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#777777] mb-1">
                  Weight (Grams)
                </label>
                <input
                  type="number"
                  placeholder="100"
                  value={labelGrams}
                  onChange={(e) => setLabelGrams(e.target.value)}
                  className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl px-3 py-2 text-xs text-[#171717] tabular-nums"
                />
              </div>
            </div>

            {/* Core Nutrition Facts */}
            <div className="pt-2 border-t border-[#EAEAE7]">
              <span className="block text-[10px] uppercase font-bold text-[#777777] mb-2">
                Nutrients per Serving
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[10px] text-[#777777] mb-0.5">Calories (kcal) *</label>
                  <input
                    type="number"
                    required
                    placeholder="350"
                    value={labelKcal}
                    onChange={(e) => setLabelKcal(e.target.value)}
                    className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-lg px-2.5 py-1.5 text-xs text-[#171717] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#777777] mb-0.5">Protein (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="8.5"
                    value={labelProtein}
                    onChange={(e) => setLabelProtein(e.target.value)}
                    className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-lg px-2.5 py-1.5 text-xs text-[#171717] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#777777] mb-0.5">Carbs (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="45.0"
                    value={labelCarbs}
                    onChange={(e) => setLabelCarbs(e.target.value)}
                    className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-lg px-2.5 py-1.5 text-xs text-[#171717] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#777777] mb-0.5">Fat (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="12.0"
                    value={labelFat}
                    onChange={(e) => setLabelFat(e.target.value)}
                    className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-lg px-2.5 py-1.5 text-xs text-[#171717] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-2.5">
                <div>
                  <label className="block text-[10px] text-[#777777] mb-0.5">Fiber (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="2.5"
                    value={labelFiber}
                    onChange={(e) => setLabelFiber(e.target.value)}
                    className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-lg px-2.5 py-1.5 text-xs text-[#171717] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#777777] mb-0.5">Sodium (mg)</label>
                  <input
                    type="number"
                    placeholder="650"
                    value={labelSodium}
                    onChange={(e) => setLabelSodium(e.target.value)}
                    className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-lg px-2.5 py-1.5 text-xs text-[#171717] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#777777] mb-0.5">Iron (mg)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="1.8"
                    value={labelIron}
                    onChange={(e) => setLabelIron(e.target.value)}
                    className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-lg px-2.5 py-1.5 text-xs text-[#171717] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#777777] mb-0.5">Calcium (mg)</label>
                  <input
                    type="number"
                    placeholder="50"
                    value={labelCalcium}
                    onChange={(e) => setLabelCalcium(e.target.value)}
                    className="w-full bg-[#F5F5F3] border border-[#EAEAE7] rounded-lg px-2.5 py-1.5 text-xs text-[#171717] tabular-nums"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#19B58A] hover:bg-[#159a75] text-white font-semibold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Verified Label Item to Meal</span>
            </button>
          </div>
        </form>
      )}

      {/* MODE 4: Food Photograph Analysis */}
      {activeTab === 'photo' && (
        <div className="space-y-4 mb-6">
          <div className="bg-white border border-[#EAEAE7] rounded-2xl p-5 text-center shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
            <div className="w-14 h-14 rounded-2xl bg-[#E4F6EF] flex items-center justify-center text-[#19B58A] mx-auto mb-3">
              <Camera className="w-7 h-7" />
            </div>
            <h4 className="text-sm font-bold text-[#171717] mb-1">
              Food Photo Analysis
            </h4>
            <p className="text-xs text-[#777777] max-w-sm mx-auto mb-4 leading-relaxed">
              Snap or upload a photo of your meal. The review screen allows you to inspect candidate food items, calibrate portions, and verify ingredients.
            </p>

            {isCompressingPhoto ? (
              <div className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl bg-[#F5F5F3] border border-[#EAEAE7] text-[#19B58A] font-semibold text-xs shadow-sm">
                <RefreshCw className="w-4 h-4 animate-spin text-[#19B58A]" />
                <span>{compressionInfo || 'Optimizing photo for Gemini...'}</span>
              </div>
            ) : (
              <label className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#19B58A] hover:bg-[#159a75] text-white font-semibold text-xs cursor-pointer shadow-md transition min-h-[44px] focus-within:ring-2 focus-within:ring-[#19B58A]">
                <Camera className="w-4 h-4" />
                <span>Select or Capture Meal Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="hidden"
                  aria-label="Upload meal photo"
                />
              </label>
            )}

            {/* Client Validation Error Banner */}
            {photoError && (
              <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-left flex items-start gap-2.5 text-xs text-rose-700">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <strong className="block text-rose-800">Invalid File:</strong>
                  <span>{photoError}</span>
                </div>
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-[#EAEAE7]">
              <span className="text-[11px] text-[#777777] uppercase tracking-wider block mb-2 font-semibold">
                Or test with sample meal photograph:
              </span>
              <div className="grid grid-cols-2 gap-3 text-left">
                <button
                  type="button"
                  onClick={() => onOpenPhotoReview('/src/assets/images/dal_bhat_thali_1791957181433.jpg')}
                  className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7] hover:border-[#19B58A] transition group text-left cursor-pointer"
                >
                  <img
                    src="/src/assets/images/dal_bhat_thali_1791957181433.jpg"
                    alt="Dal Bhat Thali"
                    className="w-full h-24 object-cover rounded-lg mb-2"
                  />
                  <span className="text-xs font-semibold text-[#171717] group-hover:text-[#19B58A] block truncate">
                    Nepali Dal Bhat Thali
                  </span>
                  <span className="text-[10px] text-[#777777] block mt-0.5">
                    Rice, Dal, Tarkari &amp; Saag
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenPhotoReview('/src/assets/images/breakfast_eggs_chiya_1791957182360.jpg')}
                  className="bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7] hover:border-[#19B58A] transition group text-left cursor-pointer"
                >
                  <img
                    src="/src/assets/images/breakfast_eggs_chiya_1791957182360.jpg"
                    alt="Morning Breakfast & Chiya"
                    className="w-full h-24 object-cover rounded-lg mb-2"
                  />
                  <span className="text-xs font-semibold text-[#171717] group-hover:text-[#19B58A] block truncate">
                    Morning Eggs &amp; Chiya
                  </span>
                  <span className="text-[10px] text-[#777777] block mt-0.5">
                    Eggs, Toast &amp; Spiced Tea
                  </span>
                </button>
              </div>
            </div>

            {/* Disclaimer */}
            <div className="mt-4 bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl p-3 text-left flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-[11px] text-[#777777] leading-normal">
                <strong className="text-[#171717]">Estimation Notice:</strong> Photo analysis is an estimate, not a scientific measurement. It cannot detect exact weights, added cooking oils, or hidden sugars. You will be able to review and correct all ingredients before saving.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Draft Items in Current Meal */}
      {parsedItems.length > 0 && (
        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 mb-6 space-y-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <div className="flex items-center justify-between border-b border-[#EAEAE7] pb-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#777777] block">
                Draft Meal Components ({parsedItems.length})
              </span>
              <input
                type="text"
                value={mealTitle}
                onChange={(e) => setMealTitle(e.target.value)}
                placeholder="Give this meal a name (e.g. Lunch Dal Bhat)"
                className="text-sm font-semibold text-[#171717] bg-transparent border-b border-dashed border-[#EAEAE7] focus:outline-none focus:border-[#19B58A] mt-0.5 w-64"
              />
            </div>
            <div className="text-right">
              <span className="text-base font-bold text-[#171717] tabular-nums">
                ~{totals.calories} kcal
              </span>
              <span className="text-[11px] text-[#777777] block tabular-nums">
                P: {totals.protein}g · C: {totals.carbs}g · F: {totals.fat}g
              </span>
            </div>
          </div>

          {/* List of items */}
          <div className="space-y-2">
            {parsedItems.map((item) => (
              <div
                key={item.id}
                className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl p-3 flex items-center justify-between gap-3"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#171717] truncate">
                      {item.name}
                    </span>
                    <span className="text-[10px] text-[#777777] font-mono">
                      ({item.gramsEstimated || 100}g)
                    </span>
                    {item.source === 'voice_entry' ? (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#E4F6EF] border border-[#0B8062]/20 text-[#0B8062] font-semibold flex items-center gap-1">
                        <Mic className="w-2.5 h-2.5" />
                        <span>Voice</span>
                      </span>
                    ) : (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-white border border-[#EAEAE7] text-[#777777] font-mono">
                        {item.source}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#777777] truncate mt-0.5">
                    {item.portionDescription}
                  </p>
                  <p className="text-[11px] text-[#777777] tabular-nums mt-0.5">
                    ~{item.calories} kcal · P: {item.protein}g · C: {item.carbs}g · F: {item.fat}g · Fib: {item.fiber}g
                  </p>
                </div>

                {/* Quantity steppers */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="flex items-center bg-white border border-[#EAEAE7] rounded-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() => handleItemQuantityChange(item.id, Math.max(0.5, item.quantity - 0.5))}
                      className="px-2 py-1 text-[#777777] hover:text-[#171717] text-xs font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="px-2 py-1 text-xs text-[#171717] tabular-nums font-semibold">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleItemQuantityChange(item.id, item.quantity + 0.5)}
                      className="px-2 py-1 text-[#777777] hover:text-[#171717] text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    className="p-1.5 text-[#999999] hover:text-[#DC2626] transition cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Uncertainty & Assumptions Notice */}
          {uncertaintyNotes.length > 0 && (
            <div className="bg-amber-50 rounded-xl p-2.5 text-[11px] text-amber-800 border border-amber-200 space-y-0.5">
              <span className="text-amber-900 font-semibold block mb-0.5">Estimation Notes &amp; Assumptions:</span>
              {uncertaintyNotes.map((note, i) => (
                <p key={i}>• {note}</p>
              ))}
            </div>
          )}

          {/* Save Action */}
          <button
            onClick={handleSaveMealCommit}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0B8062] hover:bg-[#096e54] text-white font-semibold text-xs active:scale-[0.98] transition shadow-xs min-h-[44px] cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Save {mealType.toUpperCase()} to Diary ({totals.calories} kcal)</span>
          </button>
        </div>
      )}

      {/* Discard Changes Warning Modal (Interrupted Save Protection) */}
      {showDiscardModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discard-meal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#EAEAE7] p-6 shadow-2xl text-left space-y-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div>
              <h4 id="discard-meal-title" className="text-base font-bold text-[#171717]">
                Discard Unsaved Meal?
              </h4>
              <p className="text-xs text-[#777777] mt-1 leading-relaxed">
                You have {parsedItems.length > 0 ? `${parsedItems.length} draft items` : 'unsaved notes'} that haven't been logged to your diary yet.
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
                  onCancel();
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
