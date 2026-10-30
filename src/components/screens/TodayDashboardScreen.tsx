import React, { useState, useRef } from 'react';
import { MealEntry, UserTargets, WaterLog, WorkoutEntry, MealType } from '../../types';
import { formatKcal, formatGrams } from '../../utils/nutritionCalculations';
import { optimizeFoodImage } from '../../utils/imageOptimizer';
import {
  Camera,
  Search,
  Sparkles,
  Plus,
  Droplets,
  Footprints,
  FileText,
  ChevronRight,
  Coffee,
  Sun,
  Moon,
  Cookie,
  Edit2,
  Trash2,
  Utensils,
  RefreshCw,
  Image as ImageIcon,
  X,
  AlertTriangle,
  Mic,
} from 'lucide-react';
import { DateNavigator } from '../common/DateNavigator';

interface TodayDashboardScreenProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  meals: MealEntry[];
  waterLogs: WaterLog[];
  workouts: WorkoutEntry[];
  targets: UserTargets;
  onOpenAddFood: (mealType?: MealType, defaultTab?: 'photo' | 'search' | 'text' | 'label' | 'voice') => void;
  onOpenPhotoReview: (photoSrc: string, mealType?: MealType) => void;
  onOpenScanFood?: () => void;
  onOpenWaterTracker: () => void;
  onOpenWorkoutTracker: () => void;
  onOpenMealDetails: (meal: MealEntry) => void;
  onDeleteMeal?: (mealId: string) => void;
  onQuickAddWater?: (amountMl: number) => void;
  onEndDay: () => void;
}

export const TodayDashboardScreen: React.FC<TodayDashboardScreenProps> = ({
  selectedDate,
  onSelectDate,
  meals,
  waterLogs,
  workouts,
  targets,
  onOpenAddFood,
  onOpenPhotoReview,
  onOpenScanFood,
  onOpenWaterTracker,
  onOpenWorkoutTracker,
  onOpenMealDetails,
  onDeleteMeal,
  onQuickAddWater,
  onEndDay,
}) => {
  // Photo modal & processing state
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [selectedMealTypeForScan, setSelectedMealTypeForScan] = useState<MealType>('lunch');
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressionError, setCompressionError] = useState<string | null>(null);

  // File input refs for native camera and photo library
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // Aggregate today's nutrition
  const dayMeals = meals.filter((m) => m.date === selectedDate);
  const totalCalories = dayMeals.reduce((acc, m) => acc + (m.totalCalories || 0), 0);
  const totalProtein = dayMeals.reduce((acc, m) => acc + (m.totalProtein || 0), 0);
  const totalCarbs = dayMeals.reduce((acc, m) => acc + (m.totalCarbs || 0), 0);
  const totalFat = dayMeals.reduce((acc, m) => acc + (m.totalFat || 0), 0);
  const totalFiber = dayMeals.reduce((acc, m) => acc + (m.totalFiber || 0), 0);

  // Water aggregate
  const dayWater = waterLogs.filter((w) => w.date === selectedDate);
  const hasWaterLogged = dayWater.length > 0;
  const totalWaterMl = dayWater.reduce((acc, w) => acc + (w.amountMl || 0), 0);

  // Workout aggregate
  const dayWorkouts = workouts.filter((w) => w.date === selectedDate);
  const hasWorkoutLogged = dayWorkouts.length > 0;
  const totalWorkoutMinutes = dayWorkouts.reduce((acc, w) => acc + (w.durationMinutes || 0), 0);
  const workoutsWithSteps = dayWorkouts.filter((w) => w.stepsReported !== undefined);
  const hasStepsLogged = workoutsWithSteps.length > 0;
  const loggedSteps = hasStepsLogged
    ? workoutsWithSteps.reduce((acc, w) => acc + (w.stepsReported || 0), 0)
    : undefined;

  // Calorie calculations - strictly from food intake, never subtracting exercise calories
  const targetCalories = targets.dailyCalories || 2200;
  const remainingCalories = targetCalories - totalCalories;
  const calPercent = Math.round((totalCalories / targetCalories) * 100);

  // Circular progress SVG calculations
  const radius = 54;
  const circumference = 2 * Math.PI * radius; // ~339.29
  const progressRatio = Math.min(Math.max(totalCalories / targetCalories, 0), 1);
  const strokeDashoffset = circumference * (1 - progressRatio);

  // Meal types configuration
  const mealSections: { type: MealType; title: string; icon: React.ReactNode }[] = [
    { type: 'breakfast', title: 'Breakfast', icon: <Coffee className="w-4 h-4 text-[#6B6B6B]" /> },
    { type: 'lunch', title: 'Lunch', icon: <Sun className="w-4 h-4 text-[#6B6B6B]" /> },
    { type: 'dinner', title: 'Dinner', icon: <Moon className="w-4 h-4 text-[#6B6B6B]" /> },
    { type: 'snack', title: 'Snacks', icon: <Cookie className="w-4 h-4 text-[#6B6B6B]" /> },
  ];

  // Photo Selection & Compression Handler
  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsCompressing(true);
    setCompressionError(null);

    try {
      const optimized = await optimizeFoodImage(file, 1280, 0.82);
      setShowPhotoModal(false);
      onOpenPhotoReview(optimized.dataUrl, selectedMealTypeForScan);
    } catch (err: any) {
      console.error('Photo optimization error:', err);
      setCompressionError(err.message || 'Unable to prepare image. Please select a JPEG or PNG photo.');
    } finally {
      setIsCompressing(false);
      // Reset input value so same file can be re-selected if needed
      e.target.value = '';
    }
  };

  const handleLaunchSample = (samplePath: string) => {
    setShowPhotoModal(false);
    onOpenPhotoReview(samplePath, selectedMealTypeForScan);
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-3 pb-24">
      {/* 1. Date Navigator */}
      <DateNavigator selectedDate={selectedDate} onSelectDate={onSelectDate} />

      {/* 2. Hero Daily Nutrition Summary Card */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 sm:p-5 mb-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-[#171717] tracking-tight">
            Today's Nutrition
          </h2>
          <span className="text-xs font-medium text-[#6B6B6B]">
            {dayMeals.length} {dayMeals.length === 1 ? 'meal' : 'meals'} logged
          </span>
        </div>

        {/* Circular Progress & Key Values */}
        <div className="flex flex-col sm:flex-row items-center justify-around gap-5 mb-5">
          {/* Circular Indicator */}
          <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center shrink-0">
            <svg className="w-32 h-32 sm:w-36 sm:h-36 transform -rotate-90" viewBox="0 0 128 128">
              {/* Background Track */}
              <circle
                cx="64"
                cy="64"
                r={radius}
                stroke="#EAEAE7"
                strokeWidth="8"
                fill="none"
              />
              {/* Active Progress */}
              <circle
                cx="64"
                cy="64"
                r={radius}
                stroke="#0B8062"
                strokeWidth="8"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            </svg>

            {/* Inner Content */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-semibold text-[#6B6B6B] uppercase tracking-wider leading-none mb-1">
                Eaten
              </span>
              <span className="text-2xl sm:text-3xl font-bold text-[#171717] tabular-nums leading-tight">
                {formatKcal(totalCalories)}
              </span>
              <span className="text-[11px] text-[#6B6B6B] font-medium leading-none">
                kcal
              </span>
            </div>
          </div>

          {/* Calorie Stats Breakdown */}
          <div className="w-full sm:w-auto flex flex-col justify-center space-y-2 text-left">
            <div className="flex items-baseline justify-between sm:justify-start gap-4">
              <span className="text-xs text-[#6B6B6B]">Daily Target</span>
              <span className="text-sm font-semibold text-[#171717] tabular-nums">
                {formatKcal(targetCalories)} kcal
              </span>
            </div>

            <div className="flex items-baseline justify-between sm:justify-start gap-4">
              <span className="text-xs text-[#6B6B6B]">Remaining</span>
              <span
                className={`text-sm font-semibold tabular-nums ${
                  remainingCalories >= 0 ? 'text-[#0B8062]' : 'text-[#D64545]'
                }`}
              >
                {remainingCalories >= 0
                  ? `${formatKcal(remainingCalories)} kcal left`
                  : `+${formatKcal(Math.abs(remainingCalories))} kcal over`}
              </span>
            </div>

            <div className="flex items-baseline justify-between sm:justify-start gap-4">
              <span className="text-xs text-[#6B6B6B]">Progress</span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#E4F6EF] text-[#0B8062] tabular-nums">
                {calPercent}% of target
              </span>
            </div>
          </div>
        </div>

        {/* 4 Core Compact Macronutrients Progress Bars */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3.5 border-t border-[#EAEAE7]">
          {/* Protein */}
          <div className="bg-[#F5F5F3] rounded-xl p-2.5">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-medium text-[#171717]">Protein</span>
              <span className="text-[#6B6B6B] tabular-nums text-[10px]">
                {targets.proteinGrams ? `${targets.proteinGrams}g` : '—'}
              </span>
            </div>
            <div className="text-sm font-bold text-[#171717] tabular-nums">
              {formatGrams(totalProtein)}
              <span className="text-[11px] font-normal text-[#6B6B6B] ml-0.5">g</span>
            </div>
            <div className="w-full bg-[#EAEAE7] rounded-full h-1.5 mt-1.5 overflow-hidden">
              <div
                className="bg-[#5B9BD5] h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min((totalProtein / (targets.proteinGrams || 120)) * 100, 100)}%`,
                }}
              />
            </div>
          </div>

          {/* Carbs */}
          <div className="bg-[#F5F5F3] rounded-xl p-2.5">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-medium text-[#171717]">Carbs</span>
              <span className="text-[#6B6B6B] tabular-nums text-[10px]">
                {targets.carbsGrams ? `${targets.carbsGrams}g` : '—'}
              </span>
            </div>
            <div className="text-sm font-bold text-[#171717] tabular-nums">
              {formatGrams(totalCarbs)}
              <span className="text-[11px] font-normal text-[#6B6B6B] ml-0.5">g</span>
            </div>
            <div className="w-full bg-[#EAEAE7] rounded-full h-1.5 mt-1.5 overflow-hidden">
              <div
                className="bg-[#E3A83B] h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min((totalCarbs / (targets.carbsGrams || 250)) * 100, 100)}%`,
                }}
              />
            </div>
          </div>

          {/* Fat */}
          <div className="bg-[#F5F5F3] rounded-xl p-2.5">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-medium text-[#171717]">Fat</span>
              <span className="text-[#6B6B6B] tabular-nums text-[10px]">
                {targets.fatGrams ? `${targets.fatGrams}g` : '—'}
              </span>
            </div>
            <div className="text-sm font-bold text-[#171717] tabular-nums">
              {formatGrams(totalFat)}
              <span className="text-[11px] font-normal text-[#6B6B6B] ml-0.5">g</span>
            </div>
            <div className="w-full bg-[#EAEAE7] rounded-full h-1.5 mt-1.5 overflow-hidden">
              <div
                className="bg-[#E07A5F] h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min((totalFat / (targets.fatGrams || 65)) * 100, 100)}%`,
                }}
              />
            </div>
          </div>

          {/* Fiber */}
          <div className="bg-[#F5F5F3] rounded-xl p-2.5">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-medium text-[#171717]">Fiber</span>
              <span className="text-[#6B6B6B] tabular-nums text-[10px]">
                {targets.fiberGrams ? `${targets.fiberGrams}g` : '—'}
              </span>
            </div>
            <div className="text-sm font-bold text-[#171717] tabular-nums">
              {formatGrams(totalFiber)}
              <span className="text-[11px] font-normal text-[#6B6B6B] ml-0.5">g</span>
            </div>
            <div className="w-full bg-[#EAEAE7] rounded-full h-1.5 mt-1.5 overflow-hidden">
              <div
                className="bg-[#7FA8A0] h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min((totalFiber / (targets.fiberGrams || 30)) * 100, 100)}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Primary Action Zone: Prominent "Scan Food" Button & Secondary Actions */}
      <div className="mb-5 space-y-2.5">
        {/* Primary Hero Button: Scan Food */}
        <button
          onClick={onOpenScanFood || (() => setShowPhotoModal(true))}
          className="w-full flex items-center justify-between p-3.5 sm:p-4 rounded-2xl bg-[#0B8062] hover:bg-[#096e54] text-white shadow-xs active:scale-[0.99] transition cursor-pointer group"
          aria-label="Scan food with camera"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Camera className="w-5 h-5 text-white" />
            </div>
            <div className="text-left">
              <span className="text-base font-semibold block leading-tight">
                Scan Food
              </span>
              <span className="text-xs text-white/80 block mt-0.5">
                Instant AI breakdown for Nepali &amp; global meals
              </span>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-white/70 group-hover:translate-x-0.5 transition" />
        </button>

        {/* Secondary Quick Log Actions: Voice Entry, Search, Text */}
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => onOpenAddFood(undefined, 'voice')}
            className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2.5 px-2 rounded-xl bg-[#E4F6EF] border border-[#0B8062]/25 hover:border-[#0B8062] text-[#0B8062] font-semibold transition cursor-pointer min-h-[44px] shadow-2xs group"
            aria-label="Voice Food Entry"
          >
            <Mic className="w-4 h-4 text-[#0B8062] group-hover:scale-110 transition-transform" />
            <span className="text-[11px] sm:text-xs">Voice</span>
          </button>

          <button
            onClick={() => onOpenAddFood(undefined, 'search')}
            className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2.5 px-2 rounded-xl bg-white border border-[#EAEAE7] hover:border-[#0B8062]/50 text-[#171717] font-semibold transition cursor-pointer min-h-[44px]"
          >
            <Search className="w-4 h-4 text-[#6B6B6B]" />
            <span className="text-[11px] sm:text-xs">Search</span>
          </button>

          <button
            onClick={() => onOpenAddFood(undefined, 'text')}
            className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2.5 px-2 rounded-xl bg-white border border-[#EAEAE7] hover:border-[#0B8062]/50 text-[#171717] font-semibold transition cursor-pointer min-h-[44px]"
          >
            <Sparkles className="w-4 h-4 text-[#6B6B6B]" />
            <span className="text-[11px] sm:text-xs">Text</span>
          </button>
        </div>
      </div>

      {/* Hidden File Inputs for Direct Camera and Gallery */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhotoFile}
        className="hidden"
        aria-label="Capture with Camera"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoFile}
        className="hidden"
        aria-label="Select from Library"
      />

      {/* 4. Today's Meals Section */}
      <div className="mb-5">
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-sm font-semibold text-[#171717] tracking-tight">
            Today's Meals
          </h3>
          <span className="text-xs text-[#6B6B6B]">
            {formatKcal(totalCalories)} kcal total
          </span>
        </div>

        <div className="space-y-3">
          {mealSections.map(({ type, title, icon }) => {
            const typeMeals = dayMeals.filter((m) => m.mealType === type);
            const typeCalories = typeMeals.reduce((acc, m) => acc + (m.totalCalories || 0), 0);

            return (
              <div
                key={type}
                className="bg-white border border-[#EAEAE7] rounded-2xl p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]"
              >
                {/* Meal Header */}
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#EAEAE7]">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-[#F5F5F3] flex items-center justify-center">
                      {icon}
                    </div>
                    <span className="text-sm font-semibold text-[#171717]">
                      {title}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {typeMeals.length > 0 && (
                      <span className="text-xs font-semibold text-[#171717] tabular-nums">
                        {formatKcal(typeCalories)} kcal
                      </span>
                    )}
                    <button
                      onClick={() => onOpenAddFood(type)}
                      aria-label={`Add food to ${title}`}
                      className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#E4F6EF] hover:bg-[#d0f0e4] text-[#0B8062] transition cursor-pointer min-h-[32px] min-w-[32px]"
                      title={`Add food to ${title}`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Meal Items or Low-Friction Add Button */}
                {typeMeals.length === 0 ? (
                  <button
                    onClick={() => onOpenAddFood(type)}
                    className="w-full py-2 px-3 rounded-xl border border-dashed border-[#EAEAE7] hover:border-[#0B8062] text-[#6B6B6B] hover:text-[#0B8062] bg-[#FAFAF9] flex items-center justify-center gap-1.5 text-xs font-medium transition cursor-pointer min-h-[38px]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Log {title.toLowerCase()}</span>
                  </button>
                ) : (
                  <div className="divide-y divide-[#EAEAE7]/60">
                    {typeMeals.map((meal) => (
                      <div
                        key={meal.id}
                        className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3 group"
                      >
                        {/* Food Details & Thumbnail */}
                        <div
                          onClick={() => onOpenMealDetails(meal)}
                          className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1"
                        >
                          <div className="w-9 h-9 rounded-full shrink-0 overflow-hidden bg-[#F5F5F3] border border-[#EAEAE7] flex items-center justify-center">
                            {meal.photoUrl ? (
                              <img
                                src={meal.photoUrl}
                                alt={meal.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Utensils className="w-4 h-4 text-[#6B6B6B]" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs sm:text-sm font-medium text-[#171717] truncate leading-tight group-hover:text-[#0B8062] transition">
                              {meal.title}
                            </h4>
                            <div className="text-[11px] text-[#6B6B6B] truncate mt-0.5">
                              {meal.foodItems.map((item) => item.name).join(', ') || '1 serving'}
                            </div>
                          </div>
                        </div>

                        {/* Calories & Action Controls */}
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <span className="text-xs font-semibold text-[#171717] tabular-nums block">
                              {formatKcal(meal.totalCalories)} kcal
                            </span>
                            <span className="text-[10px] text-[#6B6B6B] tabular-nums">
                              P: {formatGrams(meal.totalProtein)}g
                            </span>
                          </div>

                          <div className="flex items-center">
                            <button
                              onClick={() => onOpenMealDetails(meal)}
                              aria-label={`Edit ${meal.title}`}
                              className="p-1.5 rounded-lg text-[#6B6B6B] hover:text-[#171717] hover:bg-[#F5F5F3] transition cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
                              title="Edit meal"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {onDeleteMeal && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (window.confirm(`Delete "${meal.title}"?`)) {
                                    onDeleteMeal(meal.id);
                                  }
                                }}
                                aria-label={`Delete ${meal.title}`}
                                className="p-1.5 rounded-lg text-[#6B6B6B] hover:text-[#D64545] hover:bg-red-50 transition cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
                                title="Delete meal"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. Hydration & Activity Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-5">
        {/* Hydration Card with 1-Tap Quick Add */}
        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-3.5 flex items-center justify-between shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <div
            onClick={onOpenWaterTracker}
            className="flex items-center gap-2.5 cursor-pointer flex-1"
          >
            <div className="w-9 h-9 rounded-xl bg-[#E4F6EF] flex items-center justify-center text-[#0B8062] shrink-0">
              <Droplets className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-semibold text-[#6B6B6B] uppercase tracking-wider block">
                Hydration
              </span>
              {hasWaterLogged ? (
                <span className="text-xs sm:text-sm font-semibold text-[#171717] tabular-nums">
                  {totalWaterMl}{' '}
                  <span className="text-[11px] font-normal text-[#6B6B6B]">
                    / {targets.waterMl || 3000} ml
                  </span>
                </span>
              ) : (
                <span className="text-xs font-medium text-[#6B6B6B]">
                  Not logged
                </span>
              )}
            </div>
          </div>

          {/* Quick-add +250ml pill */}
          {onQuickAddWater && (
            <button
              onClick={() => onQuickAddWater(250)}
              className="py-1.5 px-2.5 text-xs font-semibold bg-[#E4F6EF] hover:bg-[#d0f0e4] text-[#0B8062] rounded-lg transition cursor-pointer shrink-0 min-h-[36px]"
              title="Quick add 250ml water"
            >
              +250ml
            </button>
          )}
        </div>

        {/* Movement & Workouts Card */}
        <div
          onClick={onOpenWorkoutTracker}
          className="bg-white border border-[#EAEAE7] hover:border-[#0B8062]/40 rounded-2xl p-3.5 flex items-center justify-between cursor-pointer transition shadow-[0_1px_3px_rgba(0,0,0,0.02)]"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F5F5F3] flex items-center justify-center text-[#6B6B6B] shrink-0">
              <Footprints className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-semibold text-[#6B6B6B] uppercase tracking-wider block">
                Movement
              </span>
              {hasStepsLogged || hasWorkoutLogged ? (
                <span className="text-xs sm:text-sm font-semibold text-[#171717] tabular-nums">
                  {loggedSteps !== undefined ? `${loggedSteps.toLocaleString()} steps` : ''}
                  {loggedSteps !== undefined && hasWorkoutLogged ? ' · ' : ''}
                  {hasWorkoutLogged ? `${totalWorkoutMinutes}m active` : ''}
                </span>
              ) : (
                <span className="text-xs font-medium text-[#6B6B6B]">
                  Not logged
                </span>
              )}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#6B6B6B]" />
        </div>
      </div>

      {/* 6. Day Completion Action */}
      <div className="pt-1">
        <button
          onClick={onEndDay}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white border border-[#EAEAE7] hover:border-[#0B8062] text-[#171717] hover:text-[#0B8062] font-semibold text-xs transition shadow-xs min-h-[44px] cursor-pointer"
        >
          <FileText className="w-4 h-4 text-[#0B8062]" />
          <span>View Daily Summary &amp; Habits</span>
        </button>
      </div>

      {/* 7. Scan Food Sheet / Modal */}
      {showPhotoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="scan-food-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#EAEAE7] p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#EAEAE7]">
              <div>
                <h4 id="scan-food-title" className="text-base font-semibold text-[#171717]">
                  Scan Food with Camera
                </h4>
                <p className="text-xs text-[#6B6B6B] mt-0.5">
                  Powered by multimodal nutrition analysis
                </p>
              </div>
              <button
                onClick={() => {
                  setShowPhotoModal(false);
                  setCompressionError(null);
                }}
                className="w-8 h-8 rounded-full bg-[#F5F5F3] flex items-center justify-center text-[#6B6B6B] hover:text-[#171717] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Meal Type Selector for Scan */}
            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-1.5">
                Target Meal:
              </label>
              <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#F5F5F3] rounded-xl border border-[#EAEAE7]">
                {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSelectedMealTypeForScan(t)}
                    className={`py-1.5 text-xs font-semibold rounded-lg capitalize transition cursor-pointer ${
                      selectedMealTypeForScan === t
                        ? 'bg-[#0B8062] text-white shadow-xs'
                        : 'text-[#6B6B6B] hover:text-[#171717]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Error Message */}
            {compressionError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-xs text-red-700">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{compressionError}</span>
              </div>
            )}

            {/* Loading Indicator */}
            {isCompressing && (
              <div className="py-4 text-center space-y-2">
                <RefreshCw className="w-6 h-6 animate-spin text-[#0B8062] mx-auto" />
                <p className="text-xs font-medium text-[#6B6B6B]">
                  Optimizing photograph for AI review...
                </p>
              </div>
            )}

            {/* Actions: Take Photo / Gallery */}
            {!isCompressing && (
              <div className="space-y-2.5 pt-1">
                <button
                  onClick={() => cameraInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-xl bg-[#0B8062] hover:bg-[#096e54] text-white font-semibold text-sm transition shadow-xs min-h-[48px] cursor-pointer"
                >
                  <Camera className="w-5 h-5" />
                  <span>Take Photo with Camera</span>
                </button>

                <button
                  onClick={() => galleryInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-xl bg-white border border-[#EAEAE7] hover:border-[#0B8062] text-[#171717] font-semibold text-sm transition min-h-[48px] cursor-pointer"
                >
                  <ImageIcon className="w-5 h-5 text-[#6B6B6B]" />
                  <span>Choose from Photo Library</span>
                </button>

                {/* Test Sample Option */}
                <div className="pt-2 border-t border-[#EAEAE7]">
                  <span className="text-[11px] font-semibold text-[#6B6B6B] uppercase tracking-wider block mb-2">
                    Or try a sample photo:
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleLaunchSample('/src/assets/images/dal_bhat_thali_1791957181433.jpg')}
                      className="p-2 rounded-xl border border-[#EAEAE7] hover:border-[#0B8062] bg-[#F5F5F3] text-left cursor-pointer transition group"
                    >
                      <img
                        src="/src/assets/images/dal_bhat_thali_1791957181433.jpg"
                        alt="Dal Bhat Sample"
                        className="w-full h-18 object-cover rounded-lg mb-1.5"
                      />
                      <span className="text-xs font-semibold text-[#171717] group-hover:text-[#0B8062] block truncate">
                        Dal Bhat Thali
                      </span>
                      <span className="text-[10px] text-[#6B6B6B] block">
                        Rice, Dal, Tarkari
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleLaunchSample('/src/assets/images/breakfast_eggs_chiya_1791957182360.jpg')}
                      className="p-2 rounded-xl border border-[#EAEAE7] hover:border-[#0B8062] bg-[#F5F5F3] text-left cursor-pointer transition group"
                    >
                      <img
                        src="/src/assets/images/breakfast_eggs_chiya_1791957182360.jpg"
                        alt="Morning Eggs Sample"
                        className="w-full h-18 object-cover rounded-lg mb-1.5"
                      />
                      <span className="text-xs font-semibold text-[#171717] group-hover:text-[#0B8062] block truncate">
                        Eggs &amp; Chiya
                      </span>
                      <span className="text-[10px] text-[#6B6B6B] block">
                        Toast, Eggs &amp; Tea
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
