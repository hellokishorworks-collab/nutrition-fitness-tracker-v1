import React, { useId, useState } from 'react';
import { MealEntry, UserTargets, WaterLog, WorkoutEntry, MealType } from '../../types';
import { formatKcal, formatGrams } from '../../utils/nutritionCalculations';
import { getTimeOfDayGreeting, NEPAL_TIMEZONE } from '../../utils/nepalTime';
import { VISUAL_ASSETS, getIllustrativeMealPhoto } from '../../config/assets';
import {
  Camera,
  Search,
  Plus,
  Droplets,
  Footprints,
  ChevronRight,
  Trash2,
  Utensils,
  Mic,
  ScanLine,
  ArrowRight,
  Sparkles,
  Lightbulb,
  Bookmark,
} from 'lucide-react';
import { DateNavigator } from '../common/DateNavigator';
import { getMealConfidenceStatus } from '../common/NutritionConfidenceBadge';
import { ConfirmDialog } from '../common/ConfirmDialog';
import {
  BotanicalLeafBackdrop,
  WaterGlassVisual,
  ActivityBarsVisual,
} from '../common/BotanicalArt';

interface TodayDashboardScreenProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  timezone?: string;
  userName?: string;
  meals: MealEntry[];
  waterLogs: WaterLog[];
  workouts: WorkoutEntry[];
  targets: UserTargets;
  onOpenAddFood: (mealType?: MealType, defaultTab?: 'photo' | 'search' | 'text' | 'label' | 'voice') => void;
  onOpenScanFood: () => void;
  onOpenLogFoodSheet?: () => void;
  onOpenDiary?: () => void;
  onOpenSavedMeals?: () => void;
  onOpenWaterTracker: () => void;
  onOpenWorkoutTracker: () => void;
  onOpenMealDetails: (meal: MealEntry) => void;
  onDeleteMeal?: (mealId: string) => void;
  onQuickAddWater?: (amountMl: number) => void;
  onEndDay: () => void;
}

const MEAL_DOT_COLOR: Record<MealType, string> = {
  breakfast: 'var(--macro-protein)',
  lunch: 'var(--macro-carbs)',
  dinner: 'var(--macro-fat)',
  snack: 'var(--macro-fiber)',
};

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snacks',
};

export const TodayDashboardScreen: React.FC<TodayDashboardScreenProps> = ({
  selectedDate,
  onSelectDate,
  timezone = NEPAL_TIMEZONE,
  userName = 'Friend',
  meals,
  waterLogs,
  workouts,
  targets,
  onOpenAddFood,
  onOpenScanFood,
  onOpenLogFoodSheet,
  onOpenDiary,
  onOpenSavedMeals,
  onOpenWaterTracker,
  onOpenWorkoutTracker,
  onOpenMealDetails,
  onDeleteMeal,
  onQuickAddWater,
  onEndDay,
}) => {
  const [mealPendingDelete, setMealPendingDelete] = useState<MealEntry | null>(null);
  const ringGradId = useId().replace(/:/g, '');

  const greeting = getTimeOfDayGreeting(timezone);

  // Daily aggregates (strictly computed from live application data)
  const dayMeals = meals.filter((m) => m.date === selectedDate);
  const totalCalories = dayMeals.reduce((acc, m) => acc + (m.totalCalories || 0), 0);
  const totalProtein = dayMeals.reduce((acc, m) => acc + (m.totalProtein || 0), 0);
  const totalCarbs = dayMeals.reduce((acc, m) => acc + (m.totalCarbs || 0), 0);
  const totalFat = dayMeals.reduce((acc, m) => acc + (m.totalFat || 0), 0);
  const totalFiber = dayMeals.reduce((acc, m) => acc + (m.totalFiber || 0), 0);

  const dayWater = waterLogs.filter((w) => w.date === selectedDate);
  const hasWaterLogged = dayWater.length > 0;
  const totalWaterMl = dayWater.reduce((acc, w) => acc + (w.amountMl || 0), 0);
  const waterTargetMl = targets.waterMl || 3000;
  const waterPercent = Math.min(100, Math.round((totalWaterMl / waterTargetMl) * 100));
  const waterLiters = (totalWaterMl / 1000).toFixed(totalWaterMl % 1000 === 0 ? 1 : 2).replace(/\.00$/, '.0');
  const waterTargetLiters = (waterTargetMl / 1000).toFixed(waterTargetMl % 1000 === 0 ? 1 : 1);

  const dayWorkouts = workouts.filter((w) => w.date === selectedDate);
  const hasWorkoutLogged = dayWorkouts.length > 0;
  const totalWorkoutMinutes = dayWorkouts.reduce((acc, w) => acc + (w.durationMinutes || 0), 0);
  const workoutsWithSteps = dayWorkouts.filter((w) => w.stepsReported !== undefined);
  const hasStepsLogged = workoutsWithSteps.length > 0;
  const loggedSteps = hasStepsLogged
    ? workoutsWithSteps.reduce((acc, w) => acc + (w.stepsReported || 0), 0)
    : undefined;
  const stepTarget = targets.dailySteps || 8500;
  const activeMinTarget = targets.activeMinutes || 45;
  const activityRatio = loggedSteps !== undefined
    ? Math.min(1, loggedSteps / stepTarget)
    : hasWorkoutLogged
    ? Math.min(1, totalWorkoutMinutes / activeMinTarget)
    : 0;

  // Calorie budget strictly from food intake — non-punitive presentation
  const targetCalories = targets.dailyCalories || 2200;
  const remainingCalories = targetCalories - totalCalories;
  const progressRatio = Math.min(Math.max(totalCalories / targetCalories, 0), 1);

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  const primaryMacros = [
    { label: 'Protein', value: totalProtein, target: targets.proteinGrams || 120, color: 'var(--macro-protein)' },
    { label: 'Carbs', value: totalCarbs, target: targets.carbsGrams || 250, color: 'var(--macro-carbs)' },
    { label: 'Fats', value: totalFat, target: targets.fatGrams || 65, color: 'var(--macro-fat)' },
  ];
  const fiberTarget = targets.fiberGrams || 30;
  const fiberPct = Math.min(100, Math.round((totalFiber / fiberTarget) * 100));

  // Contextual, non-punitive Healthy Tip derived from real daily data
  const healthyTip = (() => {
    if (dayMeals.length === 0) {
      return 'Start your day with a balanced plate—snap a photo or speak what you ate to see your macros effortlessly.';
    }
    if (totalFiber < fiberTarget * 0.5) {
      return 'Add more colorful vegetables, seasonal saag, or lentils for extra fiber, vitamins, and minerals!';
    }
    if (waterPercent < 45) {
      return 'Keep a glass of water nearby—steady sips throughout the day support energy and digestion.';
    }
    if (totalProtein < (targets.proteinGrams || 120) * 0.5) {
      return 'Pair dal, eggs, yogurt, or lean protein with your next meal for steady afternoon fullness.';
    }
    return 'Great rhythm today—combine colorful vegetables, whole grains, and mindful hydration to finish strong.';
  })();

  const mealTypesOrder: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
  const orderedMeals = [...dayMeals].sort(
    (a, b) => mealTypesOrder.indexOf(a.mealType) - mealTypesOrder.indexOf(b.mealType)
  );
  const loggedMealTypes = new Set(dayMeals.map((m) => m.mealType));
  const missingCoreMealTypes = (['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).filter(
    (t) => !loggedMealTypes.has(t)
  );

  return (
    <div className="max-w-2xl lg:max-w-5xl mx-auto px-4 pt-3 pb-safe-nav animate-fade-in">
      {/* 1. Botanical Editorial Greeting Hero + Date Pill */}
      <section className="relative overflow-hidden rounded-3xl pb-4 mb-1" aria-label="Welcome and date">
        <BotanicalLeafBackdrop className="w-48 h-44 sm:w-56 sm:h-52 absolute -right-8 -top-6 opacity-90" />

        <div className="relative z-10 pr-12 sm:pr-24">
          <h1 className="font-serif-display text-[28px] sm:text-[34px] font-bold text-ink tracking-tight leading-[1.12]">
            {greeting},{' '}
            <span className="block sm:inline">{userName}!</span>
          </h1>
          <p className="text-[13px] sm:text-sm text-ink-muted mt-1.5 flex items-center gap-1.5">
            <span>Make today count with healthy choices</span>
            <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--macro-carbs)' }} aria-hidden="true" />
          </p>
        </div>

        <div className="relative z-10 mt-3.5">
          <DateNavigator
            selectedDate={selectedDate}
            onSelectDate={onSelectDate}
            timezone={timezone}
            variant="pill"
          />
        </div>
      </section>

      {/* Main Responsive Layout: 1-column mobile, balanced 12-column desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* LEFT COLUMN: Nutrition Overview + Log Food CTA + Shortcuts + Hydration & Activity */}
        <div className="lg:col-span-6 space-y-3.5">
          {/* 2. Nutrition Overview Card (Reference Image 1 Ring + Bars & Reference Image 2 Daily Balance clarity) */}
          <section className="kio-card p-4 sm:p-5" aria-label="Daily nutrition summary">
            {/* Compact Daily Balance Header */}
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div>
                <h2 className="font-serif-display text-base sm:text-lg font-bold text-ink leading-tight">
                  Daily Balance
                </h2>
                <p className="text-[11px] text-ink-muted mt-0.5 tabular-nums">
                  {dayMeals.length} {dayMeals.length === 1 ? 'meal' : 'meals'} logged
                </p>
              </div>
              <span
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-full tabular-nums ${
                  remainingCalories >= 0
                    ? 'bg-accent-soft text-accent-text'
                    : 'bg-warn-soft text-warn-text border border-warn-line'
                }`}
              >
                {remainingCalories >= 0
                  ? `${formatKcal(remainingCalories)} kcal left`
                  : `${formatKcal(Math.abs(remainingCalories))} kcal above`}
              </span>
            </div>

            {/* Side-by-side Calorie Ring + Horizontal Macro Progress Bars */}
            <div className="flex items-center gap-3.5 sm:gap-5">
              {/* Circular Calorie Progress Ring */}
              <div className="relative w-[114px] h-[114px] sm:w-[128px] sm:h-[128px] flex items-center justify-center shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                  <defs>
                    <linearGradient id={`calRing-${ringGradId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="var(--accent-gradient-start)" />
                      <stop offset="100%" stopColor="var(--accent-gradient-end)" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    stroke="var(--track-bg)"
                    strokeWidth="9.5"
                    fill="none"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    stroke={remainingCalories >= 0 ? `url(#calRing-${ringGradId})` : 'var(--macro-carbs)'}
                    strokeWidth="9.5"
                    fill="none"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    className="transition-all duration-500 ease-out"
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                  <span className="text-[22px] sm:text-2xl font-extrabold text-ink tabular-nums tracking-tight leading-none">
                    {formatKcal(totalCalories)}
                  </span>
                  <span className="text-[11px] font-medium text-ink-muted tabular-nums mt-1 leading-none">
                    / {formatKcal(targetCalories)}
                  </span>
                  <span className="text-[10px] font-semibold text-ink-muted mt-0.5 leading-none">
                    kcal
                  </span>
                </div>
              </div>

              {/* Vertical hairline divider */}
              <div className="w-px self-stretch bg-line shrink-0 my-1" aria-hidden="true" />

              {/* Macro Progress Bars (Protein, Carbs, Fats) */}
              <div className="flex-1 min-w-0 space-y-2.5">
                {primaryMacros.map((m) => {
                  const pct = Math.min(100, Math.round((m.value / m.target) * 100));
                  return (
                    <div key={m.label} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-1 text-[11px] sm:text-xs">
                        <span className="flex items-center gap-1.5 font-semibold text-ink truncate">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: m.color }}
                            aria-hidden="true"
                          />
                          <span>{m.label}</span>
                        </span>
                        <div className="flex items-baseline gap-1.5 shrink-0 tabular-nums">
                          <span className="text-ink-muted text-[11px]">
                            <strong className="text-ink font-semibold">{formatGrams(m.value)}g</strong>
                            /{m.target}g
                          </span>
                          <span className="text-[11px] font-bold text-ink w-7 text-right">
                            {pct}%
                          </span>
                        </div>
                      </div>
                      <div
                        className="w-full rounded-full h-1.5 overflow-hidden"
                        style={{ backgroundColor: 'var(--track-bg)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: m.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Subtle Fiber Bar Footer */}
            <div className="mt-3.5 pt-3 border-t border-line/80 flex items-center gap-3">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-ink shrink-0">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--macro-fiber)' }}
                  aria-hidden="true"
                />
                Fiber
              </span>
              <div
                className="flex-1 rounded-full h-1.5 overflow-hidden"
                style={{ backgroundColor: 'var(--track-bg)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${fiberPct}%`, backgroundColor: 'var(--macro-fiber)' }}
                />
              </div>
              <span className="text-[11px] text-ink-muted tabular-nums shrink-0">
                <strong className="text-ink font-semibold">{formatGrams(totalFiber)}g</strong> / {fiberTarget}g
              </span>
            </div>
          </section>

          {/* 3. Large Botanical Emerald Primary Log Food CTA */}
          <button
            type="button"
            onClick={onOpenLogFoodSheet || onOpenScanFood}
            className="w-full kio-cta-primary rounded-full px-5 py-3.5 flex items-center justify-between cursor-pointer min-h-[54px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            aria-label="Log Food"
          >
            <span className="w-8 h-8 shrink-0" aria-hidden="true" />
            <span className="flex items-center gap-2.5">
              <Camera className="w-5 h-5 stroke-[2.1] text-white" />
              <span className="font-serif-display text-[17px] font-bold tracking-tight text-white">
                Log Food
              </span>
            </span>
            <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
              <ArrowRight className="w-4 h-4 text-white stroke-[2.25]" />
            </span>
          </button>

          {/* 4. Scan, Search & Voice Shortcut Pills */}
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={onOpenScanFood}
              className="kio-pill flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs sm:text-[13px] font-semibold text-ink cursor-pointer min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ScanLine className="w-4 h-4 text-accent-text stroke-[2]" />
              <span>Scan</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenAddFood(undefined, 'search')}
              className="kio-pill flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs sm:text-[13px] font-semibold text-ink cursor-pointer min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Search className="w-4 h-4 text-accent-text stroke-[2]" />
              <span>Search</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenAddFood(undefined, 'voice')}
              className="kio-pill flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs sm:text-[13px] font-semibold text-ink cursor-pointer min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Mic className="w-4 h-4 text-accent-text stroke-[2]" />
              <span>Voice</span>
            </button>
          </div>

          {/* 5. Side-by-Side Hydration & Activity Cards */}
          <div className="grid grid-cols-2 gap-3">
            {/* Hydration Card */}
            <div className="kio-card-interactive p-3.5 sm:p-4 flex flex-col justify-between gap-2.5">
              <button
                type="button"
                onClick={onOpenWaterTracker}
                className="w-full text-left flex items-start justify-between gap-1.5 cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                aria-label="Open Hydration Tracker"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Droplets
                      className="w-4 h-4 shrink-0"
                      style={{ color: 'var(--hydration-blue)' }}
                    />
                    <span className="text-xs sm:text-[13px] font-bold text-ink truncate">
                      Hydration
                    </span>
                  </div>
                  <div className="text-base sm:text-lg font-extrabold text-ink tabular-nums leading-tight">
                    {waterLiters}
                    <span className="text-xs font-medium text-ink-muted ml-1">
                      / {waterTargetLiters} L
                    </span>
                  </div>
                  {!hasWaterLogged && (
                    <span className="text-[10px] text-ink-muted block mt-0.5">Tap to log</span>
                  )}
                </div>

                <div className="flex flex-col items-center shrink-0">
                  <WaterGlassVisual percent={waterPercent} size="sm" />
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums -mt-1"
                    style={{
                      backgroundColor: 'var(--hydration-soft)',
                      color: 'var(--hydration-blue)',
                    }}
                  >
                    {waterPercent}%
                  </span>
                </div>
              </button>

              <div className="space-y-2">
                <div
                  className="w-full rounded-full h-1.5 overflow-hidden"
                  style={{ backgroundColor: 'var(--track-bg)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${waterPercent}%`,
                      backgroundColor: 'var(--hydration-blue)',
                    }}
                  />
                </div>

                {onQuickAddWater && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onQuickAddWater(250)}
                      aria-label="Add 250 ml water"
                      className="flex-1 py-1 text-[11px] font-semibold rounded-lg bg-subtle hover:bg-elevated text-ink transition cursor-pointer min-h-[30px]"
                    >
                      +250ml
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickAddWater(500)}
                      aria-label="Add 500 ml water"
                      className="flex-1 py-1 text-[11px] font-semibold rounded-lg bg-subtle hover:bg-elevated text-ink transition cursor-pointer min-h-[30px]"
                    >
                      +500ml
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Activity Card */}
            <button
              type="button"
              onClick={onOpenWorkoutTracker}
              className="kio-card-interactive p-3.5 sm:p-4 text-left flex flex-col justify-between gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              aria-label="Open Activity and Workouts"
            >
              <div className="flex items-center justify-between gap-1 w-full">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Footprints className="w-4 h-4 text-accent-text shrink-0 stroke-[2]" />
                  <span className="text-xs sm:text-[13px] font-bold text-ink truncate">
                    Activity
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" />
              </div>

              <div className="flex items-end justify-between gap-2 w-full">
                <div className="min-w-0">
                  {hasStepsLogged && loggedSteps !== undefined ? (
                    <>
                      <span className="text-base sm:text-lg font-extrabold text-ink tabular-nums block leading-tight">
                        {loggedSteps.toLocaleString()}
                      </span>
                      <span className="text-[11px] text-ink-muted block mt-0.5 truncate">
                        steps{hasWorkoutLogged ? ` · ${totalWorkoutMinutes}m` : ''}
                      </span>
                    </>
                  ) : hasWorkoutLogged ? (
                    <>
                      <span className="text-base sm:text-lg font-extrabold text-ink tabular-nums block leading-tight">
                        {totalWorkoutMinutes} min
                      </span>
                      <span className="text-[11px] text-ink-muted block mt-0.5 truncate">
                        {dayWorkouts.length} session{dayWorkouts.length > 1 ? 's' : ''}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-sm font-bold text-ink block leading-tight">
                        No logs yet
                      </span>
                      <span className="text-[11px] text-ink-muted block mt-0.5">
                        Log walk or gym
                      </span>
                    </>
                  )}
                </div>

                <ActivityBarsVisual ratio={activityRatio} className="shrink-0" />
              </div>

              <div className="text-[11px] font-medium text-accent-text flex items-center justify-between pt-1 border-t border-line/70 w-full">
                <span>
                  {hasStepsLogged || hasWorkoutLogged ? 'View sessions' : '+ Add workout'}
                </span>
                <span className="tabular-nums text-ink-muted">
                  {Math.round(activityRatio * 100)}%
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Today's Meals Timeline + Healthy Tip Banner */}
        <div className="lg:col-span-6 space-y-3.5">
          {/* 6. Today's Meals Timeline Card */}
          <section className="kio-card p-4 sm:p-5" aria-label="Today's meals">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <Utensils className="w-4 h-4 text-accent-text stroke-[2.1]" />
                <h2 className="font-serif-display text-[17px] sm:text-lg font-bold text-ink tracking-tight">
                  Today&apos;s Meals
                </h2>
              </div>

              <div className="flex items-center gap-2">
                {onOpenSavedMeals && (
                  <button
                    type="button"
                    onClick={onOpenSavedMeals}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted hover:text-accent-text px-2 py-1 rounded-full bg-subtle transition cursor-pointer"
                  >
                    <Bookmark className="w-3 h-3" />
                    <span>Saved</span>
                  </button>
                )}
                {onOpenDiary && (
                  <button
                    type="button"
                    onClick={onOpenDiary}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline cursor-pointer"
                  >
                    <span>View All</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {orderedMeals.length === 0 ? (
              <div className="rounded-2xl bg-subtle/80 border border-dashed border-line p-5 text-center space-y-2.5">
                <img
                  src={VISUAL_ASSETS.meals.breakfast}
                  alt="Illustrative healthy breakfast bowl"
                  loading="lazy"
                  width={64}
                  height={64}
                  className="w-16 h-16 rounded-full object-cover mx-auto ring-4 ring-card shadow-xs"
                />
                <div>
                  <p className="text-sm font-bold text-ink">No meals logged for this date</p>
                  <p className="text-xs text-ink-muted mt-0.5 max-w-xs mx-auto">
                    Snap a meal photo, speak in English or Nepali, or search 79 verified foods.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                  {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => onOpenAddFood(type)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-card border border-line hover:border-accent text-xs font-semibold text-ink cursor-pointer transition"
                    >
                      <Plus className="w-3 h-3 text-accent-text" />
                      <span className="capitalize">{type}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="relative space-y-2.5">
                {/* Vertical botanical timeline spine */}
                {orderedMeals.length > 1 && (
                  <span
                    className="absolute left-[7px] top-6 bottom-6 w-px bg-line pointer-events-none"
                    aria-hidden="true"
                  />
                )}

                {orderedMeals.map((meal) => {
                  const hasRealPhoto = Boolean(meal.photoUrl);
                  const thumbSrc = meal.photoUrl || getIllustrativeMealPhoto(meal.mealType, meal.title);
                  const conf = getMealConfidenceStatus(meal);
                  const summaryItems =
                    meal.foodItems.map((i) => i.name).join(', ') || '1 serving';

                  return (
                    <div key={meal.id} className="relative flex items-center gap-2.5 pl-0.5">
                      {/* Colored Timeline Dot */}
                      <span
                        className="relative z-10 w-3 h-3 rounded-full ring-4 ring-card shrink-0"
                        style={{ backgroundColor: MEAL_DOT_COLOR[meal.mealType] }}
                        aria-hidden="true"
                      />

                      {/* Meal Row Pill Card */}
                      <div className="flex-1 min-w-0 flex items-center justify-between gap-2.5 rounded-2xl bg-subtle/80 hover:bg-subtle border border-line/70 px-3 py-2.5 transition group">
                        <button
                          type="button"
                          onClick={() => onOpenMealDetails(meal)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          <div className="w-11 h-11 rounded-full shrink-0 overflow-hidden bg-card ring-2 ring-card shadow-xs">
                            <img
                              src={thumbSrc}
                              alt={
                                hasRealPhoto
                                  ? `${meal.title} photo`
                                  : `Illustrative ${MEAL_LABELS[meal.mealType].toLowerCase()} dish`
                              }
                              loading="lazy"
                              width={44}
                              height={44}
                              className="w-full h-full object-cover"
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs sm:text-[13px] font-bold text-ink truncate group-hover:text-accent-text transition">
                                {MEAL_LABELS[meal.mealType]}
                              </span>
                              {conf.label && (
                                <span
                                  className={`text-[9.5px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 border ${
                                    conf.hasAmbiguous
                                      ? 'bg-danger-soft text-danger-text border-line'
                                      : 'bg-warn-soft text-warn-text border-warn-line'
                                  }`}
                                >
                                  {conf.label}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-ink-muted truncate mt-0.5">
                              {meal.title || summaryItems}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <div className="text-right">
                            <span className="text-xs sm:text-[13px] font-bold text-accent-text tabular-nums block">
                              {formatKcal(meal.totalCalories)} cal
                            </span>
                            <span className="text-[10px] text-ink-muted tabular-nums block">
                              P {formatGrams(meal.totalProtein)}g
                            </span>
                          </div>

                          {onDeleteMeal && (
                            <button
                              type="button"
                              onClick={() => setMealPendingDelete(meal)}
                              aria-label={`Delete ${meal.title}`}
                              className="p-1.5 rounded-lg text-ink-muted hover:text-danger-text hover:bg-danger-soft transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5 stroke-[1.85]" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quick Add Remaining Meal Slots */}
            {orderedMeals.length > 0 && missingCoreMealTypes.length > 0 && (
              <div className="mt-3.5 pt-3 border-t border-line/80 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-ink-muted mr-1">Add next:</span>
                {missingCoreMealTypes.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => onOpenAddFood(type)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-subtle hover:bg-accent-soft text-ink hover:text-accent-text text-[11px] font-semibold transition cursor-pointer capitalize"
                  >
                    <Plus className="w-3 h-3 text-accent-text" />
                    <span>{type}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* 7. Healthy Tip Pale-Sage Botanical Banner (links to Daily Report) */}
          <button
            type="button"
            onClick={onEndDay}
            className="w-full kio-tip-banner p-4 flex items-center justify-between gap-3 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            aria-label="Open Daily Health Summary and Healthy Tip"
          >
            <div className="flex items-start gap-2.5 flex-1 min-w-0">
              <div className="w-8 h-8 rounded-full bg-warn-soft border border-warn-line flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                <Lightbulb className="w-4 h-4 text-warn-text stroke-[2.2]" />
              </div>
              <div className="min-w-0">
                <span className="text-xs sm:text-[13px] font-bold text-ink block">
                  Healthy Tip
                </span>
                <p className="text-[11.5px] sm:text-xs text-ink-muted leading-snug mt-0.5 line-clamp-2">
                  {healthyTip}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <img
                src={VISUAL_ASSETS.banners.healthyTipVeggies}
                alt="Fresh colorful broccoli, carrots, tomatoes, and leafy greens"
                loading="lazy"
                width={96}
                height={62}
                className="w-20 h-13 sm:w-24 sm:h-15 object-contain drop-shadow-xs"
              />
              <span className="w-8 h-8 rounded-full bg-card border border-line flex items-center justify-center text-ink-muted group-hover:text-accent-text group-hover:border-accent/40 transition shrink-0 shadow-2xs">
                <ChevronRight className="w-4 h-4 stroke-[2.2]" />
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* Native Accessible Delete Confirmation */}
      <ConfirmDialog
        isOpen={mealPendingDelete !== null}
        title="Delete this meal?"
        description={
          mealPendingDelete
            ? `Remove "${mealPendingDelete.title}" (${formatKcal(mealPendingDelete.totalCalories)} kcal) from your diary?`
            : ''
        }
        confirmLabel="Delete Meal"
        cancelLabel="Keep"
        destructive
        onConfirm={() => {
          if (mealPendingDelete && onDeleteMeal) {
            onDeleteMeal(mealPendingDelete.id);
          }
          setMealPendingDelete(null);
        }}
        onCancel={() => setMealPendingDelete(null)}
      />
    </div>
  );
};
