import React, { useState } from 'react';
import { MealEntry, WaterLog, WorkoutEntry, UserTargets, UserProfile, WeightLog } from '../../types';
import { formatKcal, formatGrams } from '../../utils/nutritionCalculations';
import { getTodayDateString, shiftDate, NEPAL_TIMEZONE } from '../../utils/nepalTime';
import { Calendar, FileText, Droplets, ChevronRight, ShieldAlert } from 'lucide-react';
import { WeightBmiLineChart } from '../common/WeightBmiLineChart';
import { BmiCalculator } from '../common/BmiCalculator';
import { WellnessPageHeader } from '../common/BotanicalArt';

interface SummariesScreenProps {
  meals: MealEntry[];
  waterLogs: WaterLog[];
  workouts: WorkoutEntry[];
  targets: UserTargets;
  profile?: UserProfile;
  weightLogs?: WeightLog[];
  onQuickLogWeight?: (weightKg: number, date?: string) => void;
  onSaveToProfile?: (weightKg: number, heightCm: number) => void;
  onUpdateGoalWeight?: (goalWeightKg: number) => void;
  onOpenDailyReport?: () => void;
  onOpenActivityHydration?: () => void;
}

export const SummariesScreen: React.FC<SummariesScreenProps> = ({
  meals,
  waterLogs,
  workouts,
  targets,
  profile,
  weightLogs = [],
  onQuickLogWeight,
  onSaveToProfile,
  onUpdateGoalWeight,
  onOpenDailyReport,
  onOpenActivityHydration,
}) => {
  const [period, setPeriod] = useState<'7_days' | '30_days'>('30_days');

  const timezone = profile?.timezone || NEPAL_TIMEZONE;
  const isUnder18 = Boolean(profile?.isUnder18 || (profile?.age !== undefined && profile.age < 18));
  const daysCount = period === '7_days' ? 7 : 30;
  const todayStr = getTodayDateString(timezone);
  const cutoffDateStr = shiftDate(todayStr, -(daysCount - 1));

  const filteredMeals = meals.filter((m) => m.date >= cutoffDateStr && m.date <= todayStr);
  const filteredWater = waterLogs.filter((w) => w.date >= cutoffDateStr && w.date <= todayStr);
  const filteredWorkouts = workouts.filter((w) => w.date >= cutoffDateStr && w.date <= todayStr);
  const filteredWeights = weightLogs.filter((w) => w.date >= cutoffDateStr && w.date <= todayStr);
  const chartWeightLogs = filteredWeights.length > 0 ? filteredWeights : weightLogs;

  const distinctFoodDays = Array.from(new Set(filteredMeals.map((m) => m.date)));
  const foodLoggedDaysCount = distinctFoodDays.length;

  const totalPeriodCalories = filteredMeals.reduce((acc, m) => acc + (m.totalCalories || 0), 0);
  const avgCaloriesPerLoggedDay =
    foodLoggedDaysCount > 0 ? Math.round(totalPeriodCalories / foodLoggedDaysCount) : 0;

  const totalPeriodProtein = filteredMeals.reduce((acc, m) => acc + (m.totalProtein || 0), 0);
  const avgProteinPerLoggedDay =
    foodLoggedDaysCount > 0
      ? Math.round((totalPeriodProtein / foodLoggedDaysCount) * 10) / 10
      : 0;

  const totalPeriodWater = filteredWater.reduce((acc, w) => acc + w.amountMl, 0);
  const distinctWaterDays = Array.from(new Set(filteredWater.map((w) => w.date)));
  const avgWaterPerLoggedDay =
    distinctWaterDays.length > 0 ? Math.round(totalPeriodWater / distinctWaterDays.length) : 0;

  const foodCountMap: Record<string, number> = {};
  filteredMeals.forEach((m) => {
    m.foodItems.forEach((item) => {
      foodCountMap[item.name] = (foodCountMap[item.name] || 0) + 1;
    });
  });
  const topFoods = Object.entries(foodCountMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const totalWorkoutMinutes = filteredWorkouts.reduce((acc, w) => acc + w.durationMinutes, 0);

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 pb-safe-nav space-y-5 animate-fade-in">
      {/* Botanical Header + Unified Period Selector */}
      <WellnessPageHeader
        title="Insights"
        subtitle={`Honest averages across logged days${isUnder18 ? ' and healthy habits' : ', body trends, and movement'}.`}
        rightSlot={
          <div className="flex items-center gap-1 bg-card p-1 rounded-full border border-line shrink-0 shadow-2xs">
            <button
              type="button"
              onClick={() => setPeriod('7_days')}
              aria-pressed={period === '7_days'}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition cursor-pointer ${
                period === '7_days' ? 'kio-cta-primary' : 'text-ink-muted hover:text-ink'
              }`}
            >
              7 Days
            </button>
            <button
              type="button"
              onClick={() => setPeriod('30_days')}
              aria-pressed={period === '30_days'}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition cursor-pointer ${
                period === '30_days' ? 'kio-cta-primary' : 'text-ink-muted hover:text-ink'
              }`}
            >
              30 Days
            </button>
          </div>
        }
      />

      {/* Logged Days Transparency Bar */}
      <div className="kio-card rounded-2xl p-4 flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-accent-soft flex items-center justify-center shrink-0">
          <Calendar className="w-4 h-4 text-accent-text stroke-[1.85]" />
        </div>
        <div className="text-xs text-ink leading-relaxed">
          <strong className="block font-semibold">
            {foodLoggedDaysCount} of {daysCount} days logged
          </strong>
          <span className="text-ink-muted block mt-0.5">
            Averages below divide only by days you actually logged—never diluted by unlogged days.
          </span>
        </div>
      </div>

      {/* 4 Core Averages */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="kio-card rounded-2xl p-4">
          <span className="text-[11px] font-medium text-ink-muted block">Avg Energy</span>
          <span className="text-xl font-bold text-ink tabular-nums block mt-1">
            {avgCaloriesPerLoggedDay ? formatKcal(avgCaloriesPerLoggedDay) : '—'}
          </span>
          <span className="text-[11px] text-ink-muted">kcal / day</span>
        </div>

        <div className="kio-card rounded-2xl p-4">
          <span className="text-[11px] font-medium text-ink-muted block">Avg Protein</span>
          <span className="text-xl font-bold text-ink tabular-nums block mt-1">
            {avgProteinPerLoggedDay ? `${formatGrams(avgProteinPerLoggedDay)}g` : '—'}
          </span>
          <span className="text-[11px] text-ink-muted">grams / day</span>
        </div>

        <div className="kio-card rounded-2xl p-4">
          <span className="text-[11px] font-medium text-ink-muted block">Avg Hydration</span>
          <span className="text-xl font-bold text-ink tabular-nums block mt-1">
            {avgWaterPerLoggedDay ? avgWaterPerLoggedDay : '—'}
          </span>
          <span className="text-[11px] text-ink-muted">ml / day</span>
        </div>

        <div className="kio-card rounded-2xl p-4">
          <span className="text-[11px] font-medium text-ink-muted block">Workouts</span>
          <span className="text-xl font-bold text-ink tabular-nums block mt-1">
            {filteredWorkouts.length}
          </span>
          <span className="text-[11px] text-ink-muted">{totalWorkoutMinutes} min total</span>
        </div>
      </div>

      {/* Contextual Secondary Destinations */}
      {(onOpenDailyReport || onOpenActivityHydration) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {onOpenDailyReport && (
            <button
              type="button"
              onClick={onOpenDailyReport}
              className="kio-card hover:bg-elevated rounded-2xl p-3.5 flex items-center justify-between text-left transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="flex items-center gap-2.5 text-xs font-semibold text-ink">
                <FileText className="w-4 h-4 text-accent-text stroke-[1.85]" />
                <span>Open Daily Summary Report</span>
              </span>
              <ChevronRight className="w-4 h-4 text-ink-muted" />
            </button>
          )}
          {onOpenActivityHydration && (
            <button
              type="button"
              onClick={onOpenActivityHydration}
              className="kio-card hover:bg-elevated rounded-2xl p-3.5 flex items-center justify-between text-left transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="flex items-center gap-2.5 text-xs font-semibold text-ink">
                <Droplets className="w-4 h-4 text-accent-text stroke-[1.85]" />
                <span>Hydration &amp; Workout Logs</span>
              </span>
              <ChevronRight className="w-4 h-4 text-ink-muted" />
            </button>
          )}
        </div>
      )}

      {/* Body Metrics: Youth Health Shield for <18, Honest Trends & BMI for Adults */}
      {isUnder18 ? (
        <div className="kio-card rounded-2xl p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-warn-text">
            <ShieldAlert className="w-4 h-4 shrink-0 stroke-[2]" />
            <h2 className="text-sm font-semibold text-ink">Youth Health Shield Active</h2>
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">
            For ages under 18, Kio Health hides weight-loss goals and adult BMI cutoffs. Focus on steady energy, diverse home-cooked meals, hydration, and activities you enjoy.
          </p>
        </div>
      ) : (
        <>
          <WeightBmiLineChart
            weightLogs={chartWeightLogs}
            heightCm={profile?.heightCm}
            currentWeightKg={profile?.weightKg}
            goalWeightKg={targets.goalWeightKg}
            userUnits={profile?.units || 'metric'}
            period={period}
            onUpdateWeight={onQuickLogWeight}
            onQuickLogWeight={onQuickLogWeight}
            onUpdateGoalWeight={onUpdateGoalWeight}
          />

          <BmiCalculator
            initialHeightCm={profile?.heightCm}
            initialWeightKg={profile?.weightKg}
            units={profile?.units || 'metric'}
            isUnder18={false}
            onSaveToProfile={onSaveToProfile}
            onLogWeightEntry={onQuickLogWeight}
            title="Body Mass Index & Reference Corridors"
          />
        </>
      )}

      {/* Most Frequent Foods */}
      <div className="kio-card rounded-2xl p-4 sm:p-5 space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Most Logged Foods ({period === '7_days' ? '7 Days' : '30 Days'})
        </h2>

        {topFoods.length === 0 ? (
          <p className="text-xs text-ink-muted">No foods logged in this window yet.</p>
        ) : (
          <div className="space-y-2">
            {topFoods.map(([foodName, count]) => (
              <div
                key={foodName}
                className="flex items-center justify-between bg-subtle px-3 py-2.5 rounded-xl border border-line"
              >
                <span className="text-xs font-semibold text-ink truncate">{foodName}</span>
                <span className="text-xs font-bold text-accent-text tabular-nums shrink-0 ml-2">
                  {count}×
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
