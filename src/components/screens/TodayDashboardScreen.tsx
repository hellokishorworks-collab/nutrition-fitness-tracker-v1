import React from 'react';
import { MealEntry, UserTargets, WaterLog, WorkoutEntry, MealType } from '../../types';
import { formatKcal, formatGrams } from '../../utils/nutritionCalculations';
import {
  Plus,
  Droplets,
  Footprints,
  Dumbbell,
  FileText,
  ChevronRight,
  Coffee,
  Sun,
  Moon,
  Cookie,
  Edit2,
  Trash2,
  Utensils,
  AlertCircle,
} from 'lucide-react';
import { DateNavigator } from '../common/DateNavigator';

interface TodayDashboardScreenProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  meals: MealEntry[];
  waterLogs: WaterLog[];
  workouts: WorkoutEntry[];
  targets: UserTargets;
  onOpenAddFood: (mealType?: MealType) => void;
  onOpenWaterTracker: () => void;
  onOpenWorkoutTracker: () => void;
  onOpenMealDetails: (meal: MealEntry) => void;
  onDeleteMeal?: (mealId: string) => void;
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
  onOpenWaterTracker,
  onOpenWorkoutTracker,
  onOpenMealDetails,
  onDeleteMeal,
  onEndDay,
}) => {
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
    { type: 'breakfast', title: 'Breakfast', icon: <Coffee className="w-4 h-4 text-[#777777]" /> },
    { type: 'lunch', title: 'Lunch', icon: <Sun className="w-4 h-4 text-[#777777]" /> },
    { type: 'dinner', title: 'Dinner', icon: <Moon className="w-4 h-4 text-[#777777]" /> },
    { type: 'snack', title: 'Snacks', icon: <Cookie className="w-4 h-4 text-[#777777]" /> },
  ];

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-28">
      {/* 1. Date Selector */}
      <DateNavigator selectedDate={selectedDate} onSelectDate={onSelectDate} />

      {/* 2. Daily Nutrition Summary Card (Primary Component) */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-5 mb-5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base sm:text-lg font-semibold text-[#171717] tracking-tight">
            Today's Progress
          </h2>
          <span className="text-xs font-medium text-[#777777]">
            {dayMeals.length} {dayMeals.length === 1 ? 'meal' : 'meals'} logged
          </span>
        </div>

        {/* Circular Progress & Intake Highlights */}
        <div className="flex flex-col sm:flex-row items-center justify-around gap-6 mb-6">
          {/* Circular Indicator */}
          <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
            <svg className="w-36 h-36 transform -rotate-90" viewBox="0 0 128 128">
              {/* Remaining Track */}
              <circle
                cx="64"
                cy="64"
                r={radius}
                stroke="#EAEAE7"
                strokeWidth="8"
                fill="none"
              />
              {/* Progress Ring */}
              <circle
                cx="64"
                cy="64"
                r={radius}
                stroke="#19B58A"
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
              <span className="text-[11px] font-medium text-[#777777] uppercase tracking-wider leading-none mb-1">
                Consumed
              </span>
              <span className="text-2xl sm:text-3xl font-bold text-[#171717] tabular-nums leading-none">
                {formatKcal(totalCalories)}
              </span>
              <span className="text-[11px] text-[#999999] font-medium leading-none mt-1">
                kcal
              </span>
            </div>
          </div>

          {/* Right Summary Stats */}
          <div className="w-full sm:w-auto flex flex-col justify-center space-y-3 text-left">
            <div className="flex items-baseline justify-between sm:justify-start gap-4">
              <span className="text-xs text-[#777777] font-medium">Daily Target</span>
              <span className="text-sm font-semibold text-[#171717] tabular-nums">
                {formatKcal(targetCalories)} kcal
              </span>
            </div>

            <div className="flex items-baseline justify-between sm:justify-start gap-4">
              <span className="text-xs text-[#777777] font-medium">Remaining</span>
              <span
                className={`text-sm font-semibold tabular-nums ${
                  remainingCalories >= 0 ? 'text-[#19B58A]' : 'text-amber-600'
                }`}
              >
                {remainingCalories >= 0
                  ? `${formatKcal(remainingCalories)} kcal left`
                  : `+${formatKcal(Math.abs(remainingCalories))} kcal over`}
              </span>
            </div>

            <div className="flex items-baseline justify-between sm:justify-start gap-4">
              <span className="text-xs text-[#777777] font-medium">Completion</span>
              <span className="text-sm font-semibold text-[#171717] tabular-nums">
                {calPercent}%
              </span>
            </div>
          </div>
        </div>

        {/* 4 Core Macronutrients Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#EAEAE7]">
          {/* Protein */}
          <div className="bg-[#F5F5F3] rounded-xl p-3">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-medium text-[#777777]">Protein</span>
              <span className="text-[#999999] tabular-nums">
                {targets.proteinGrams ? `${targets.proteinGrams}g` : 'Target unset'}
              </span>
            </div>
            <div className="text-base font-bold text-[#171717] tabular-nums">
              {formatGrams(totalProtein)}
              <span className="text-xs font-normal text-[#777777] ml-0.5">g</span>
            </div>
            <div className="w-full bg-[#EAEAE7] rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className="bg-[#19B58A] h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(
                    (totalProtein / (targets.proteinGrams || 120)) * 100,
                    100
                  )}%`,
                }}
              />
            </div>
          </div>

          {/* Carbs */}
          <div className="bg-[#F5F5F3] rounded-xl p-3">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-medium text-[#777777]">Carbs</span>
              <span className="text-[#999999] tabular-nums">
                {targets.carbsGrams ? `${targets.carbsGrams}g` : 'Target unset'}
              </span>
            </div>
            <div className="text-base font-bold text-[#171717] tabular-nums">
              {formatGrams(totalCarbs)}
              <span className="text-xs font-normal text-[#777777] ml-0.5">g</span>
            </div>
            <div className="w-full bg-[#EAEAE7] rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className="bg-[#4A90E2] h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(
                    (totalCarbs / (targets.carbsGrams || 250)) * 100,
                    100
                  )}%`,
                }}
              />
            </div>
          </div>

          {/* Fat */}
          <div className="bg-[#F5F5F3] rounded-xl p-3">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-medium text-[#777777]">Fat</span>
              <span className="text-[#999999] tabular-nums">
                {targets.fatGrams ? `${targets.fatGrams}g` : 'Target unset'}
              </span>
            </div>
            <div className="text-base font-bold text-[#171717] tabular-nums">
              {formatGrams(totalFat)}
              <span className="text-xs font-normal text-[#777777] ml-0.5">g</span>
            </div>
            <div className="w-full bg-[#EAEAE7] rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className="bg-[#E67E22] h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(
                    (totalFat / (targets.fatGrams || 65)) * 100,
                    100
                  )}%`,
                }}
              />
            </div>
          </div>

          {/* Fiber */}
          <div className="bg-[#F5F5F3] rounded-xl p-3">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-medium text-[#777777]">Fiber</span>
              <span className="text-[#999999] tabular-nums">
                {targets.fiberGrams ? `${targets.fiberGrams}g` : 'Target unset'}
              </span>
            </div>
            <div className="text-base font-bold text-[#171717] tabular-nums">
              {formatGrams(totalFiber)}
              <span className="text-xs font-normal text-[#777777] ml-0.5">g</span>
            </div>
            <div className="w-full bg-[#EAEAE7] rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className="bg-[#16A085] h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(
                    (totalFiber / (targets.fiberGrams || 30)) * 100,
                    100
                  )}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Today's Meal Plan */}
      <div className="mb-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base sm:text-lg font-semibold text-[#171717] tracking-tight">
            Today's Meal Plan
          </h2>
          <button
            onClick={() => onOpenAddFood()}
            className="flex items-center gap-1 text-xs font-semibold text-[#19B58A] hover:text-[#159a75] transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Food</span>
          </button>
        </div>

        {/* 4 Meal Categories */}
        <div className="space-y-3.5">
          {mealSections.map(({ type, title, icon }) => {
            const typeMeals = dayMeals.filter((m) => m.mealType === type);
            const typeCalories = typeMeals.reduce((acc, m) => acc + (m.totalCalories || 0), 0);

            return (
              <div
                key={type}
                className="bg-white border border-[#EAEAE7] rounded-2xl p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]"
              >
                {/* Meal Section Header */}
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#EAEAE7]">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-[#F5F5F3] flex items-center justify-center">
                      {icon}
                    </div>
                    <h3 className="text-sm font-semibold text-[#171717]">
                      {title}
                    </h3>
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
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-[#E4F6EF] hover:bg-[#d4f2e6] text-[#19B58A] transition cursor-pointer min-h-[32px] min-w-[32px]"
                      title={`Add food to ${title}`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Logged Foods List or Subtle Add Action */}
                {typeMeals.length === 0 ? (
                  <button
                    onClick={() => onOpenAddFood(type)}
                    className="w-full py-2.5 px-3 rounded-xl border border-dashed border-[#EAEAE7] hover:border-[#19B58A] text-[#777777] hover:text-[#19B58A] bg-[#FAFAF9] flex items-center justify-center gap-1.5 text-xs font-medium transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add {title.toLowerCase()}</span>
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
                          className="flex items-center gap-3 min-w-0 cursor-pointer flex-1"
                        >
                          {/* Circular Thumbnail or Placeholder */}
                          <div className="w-10 h-10 rounded-full shrink-0 overflow-hidden bg-[#F5F5F3] border border-[#EAEAE7] flex items-center justify-center">
                            {meal.photoDataUrl ? (
                              <img
                                src={meal.photoDataUrl}
                                alt={meal.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Utensils className="w-4 h-4 text-[#999999]" />
                            )}
                          </div>

                          {/* Titles and Ingredients preview */}
                          <div className="min-w-0 flex-1">
                            <h4 className="text-sm font-medium text-[#171717] truncate leading-tight group-hover:text-[#19B58A] transition">
                              {meal.title}
                            </h4>
                            <div className="text-[11px] text-[#777777] truncate mt-0.5">
                              {meal.foodItems.map((item) => item.name).join(', ') || '1 serving'}
                            </div>
                          </div>
                        </div>

                        {/* Calories & Action Controls */}
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <span className="text-xs font-semibold text-[#171717] tabular-nums block">
                              ~{formatKcal(meal.totalCalories)} kcal
                            </span>
                            <span className="text-[10px] text-[#999999] tabular-nums">
                              P: {formatGrams(meal.totalProtein)}g
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => onOpenMealDetails(meal)}
                              aria-label={`Edit ${meal.title}`}
                              className="p-1.5 rounded-lg text-[#777777] hover:text-[#171717] hover:bg-[#F5F5F3] transition cursor-pointer"
                              title="Edit meal"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {onDeleteMeal && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (window.confirm(`Delete "${meal.title}" from today's log?`)) {
                                    onDeleteMeal(meal.id);
                                  }
                                }}
                                aria-label={`Delete ${meal.title}`}
                                className="p-1.5 rounded-lg text-[#999999] hover:text-[#DC2626] hover:bg-red-50 transition cursor-pointer"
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

      {/* 4. Water & Activity Preview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
        {/* Water Card */}
        <div
          onClick={onOpenWaterTracker}
          className="bg-white border border-[#EAEAE7] hover:border-[#19B58A]/50 rounded-2xl p-4 flex items-center justify-between cursor-pointer transition shadow-[0_1px_3px_rgba(0,0,0,0.02)]"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E4F6EF] flex items-center justify-center text-[#19B58A]">
              <Droplets className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-medium text-[#777777] uppercase tracking-wider block">
                Water Hydration
              </span>
              {hasWaterLogged ? (
                <span className="text-sm font-semibold text-[#171717] tabular-nums">
                  {totalWaterMl}{' '}
                  <span className="text-xs font-normal text-[#777777]">
                    / {targets.waterMl || 3000} ml
                  </span>
                </span>
              ) : (
                <span className="text-xs font-medium text-[#999999]">
                  Not logged
                </span>
              )}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#999999]" />
        </div>

        {/* Movement & Workouts Card */}
        <div
          onClick={onOpenWorkoutTracker}
          className="bg-white border border-[#EAEAE7] hover:border-[#19B58A]/50 rounded-2xl p-4 flex items-center justify-between cursor-pointer transition shadow-[0_1px_3px_rgba(0,0,0,0.02)]"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5F5F3] flex items-center justify-center text-[#777777]">
              <Footprints className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-medium text-[#777777] uppercase tracking-wider block">
                Movement &amp; Workouts
              </span>
              {hasStepsLogged || hasWorkoutLogged ? (
                <span className="text-sm font-semibold text-[#171717] tabular-nums">
                  {loggedSteps !== undefined ? `${loggedSteps.toLocaleString()} steps` : ''}
                  {loggedSteps !== undefined && hasWorkoutLogged ? ' · ' : ''}
                  {hasWorkoutLogged ? `${totalWorkoutMinutes}m active` : ''}
                </span>
              ) : (
                <span className="text-xs font-medium text-[#999999]">
                  Not logged
                </span>
              )}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#999999]" />
        </div>
      </div>

      {/* 5. "End the Day" Action */}
      <div className="pt-1">
        <button
          onClick={onEndDay}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white border border-[#EAEAE7] hover:border-[#19B58A] text-[#171717] hover:text-[#19B58A] font-medium text-xs transition shadow-sm min-h-[44px] cursor-pointer"
        >
          <FileText className="w-4 h-4 text-[#19B58A]" />
          <span>End the day &amp; generate report</span>
        </button>
      </div>
    </div>
  );
};
