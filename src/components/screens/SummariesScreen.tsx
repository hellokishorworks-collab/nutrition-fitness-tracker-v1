import React, { useState } from 'react';
import { MealEntry, WaterLog, WorkoutEntry, UserTargets, UserProfile, WeightLog } from '../../types';
import { formatKcal, formatGrams } from '../../utils/nutritionCalculations';
import { getTodayDateString, shiftDate, NEPAL_TIMEZONE } from '../../utils/nepalTime';
import { BarChart3, TrendingUp, Calendar, AlertTriangle, CheckCircle2, Scale } from 'lucide-react';
import { WeightBmiLineChart } from '../common/WeightBmiLineChart';
import { BmiCalculator } from '../common/BmiCalculator';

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
}) => {
  const [period, setPeriod] = useState<'7_days' | '30_days'>('30_days');

  const daysCount = period === '7_days' ? 7 : 30;
  const todayStr = getTodayDateString(NEPAL_TIMEZONE);
  const cutoffDateStr = shiftDate(todayStr, -(daysCount - 1));

  // Filter logs within timeframe
  const filteredMeals = meals.filter(m => m.date >= cutoffDateStr && m.date <= todayStr);
  const filteredWater = waterLogs.filter(w => w.date >= cutoffDateStr && w.date <= todayStr);
  const filteredWorkouts = workouts.filter(w => w.date >= cutoffDateStr && w.date <= todayStr);

  // Filter weight logs for period
  const filteredWeights = weightLogs.filter(w => w.date >= cutoffDateStr && w.date <= todayStr);
  // If no weight logs in filtered timeframe, pass all available weight logs up to today for continuity
  const chartWeightLogs = filteredWeights.length > 0 ? filteredWeights : weightLogs;

  // Distinct days logged
  const distinctFoodDays = Array.from(new Set(filteredMeals.map(m => m.date)));
  const foodLoggedDaysCount = distinctFoodDays.length;

  // Averages calculated over logged days (strictly explaining the denominator)
  const totalPeriodCalories = filteredMeals.reduce((acc, m) => acc + (m.totalCalories || 0), 0);
  const avgCaloriesPerLoggedDay = foodLoggedDaysCount > 0 ? Math.round(totalPeriodCalories / foodLoggedDaysCount) : 0;

  const totalPeriodProtein = filteredMeals.reduce((acc, m) => acc + (m.totalProtein || 0), 0);
  const avgProteinPerLoggedDay = foodLoggedDaysCount > 0 ? Math.round((totalPeriodProtein / foodLoggedDaysCount) * 10) / 10 : 0;

  const totalPeriodWater = filteredWater.reduce((acc, w) => acc + w.amountMl, 0);
  const distinctWaterDays = Array.from(new Set(filteredWater.map(w => w.date)));
  const avgWaterPerLoggedDay = distinctWaterDays.length > 0 ? Math.round(totalPeriodWater / distinctWaterDays.length) : 0;

  // Frequency of foods
  const foodCountMap: Record<string, number> = {};
  filteredMeals.forEach(m => {
    m.foodItems.forEach(item => {
      foodCountMap[item.name] = (foodCountMap[item.name] || 0) + 1;
    });
  });
  const topFoods = Object.entries(foodCountMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const totalWorkoutMinutes = filteredWorkouts.reduce((acc, w) => acc + w.durationMinutes, 0);

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 pb-28 space-y-5">
      {/* Top Title Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-[#171717] tracking-tight">
            Nutrition &amp; Habits Analytics
          </h2>
          <p className="text-xs text-[#6B6B6B] mt-0.5">
            Summaries, weight trends, and BMI progression.
          </p>
        </div>

        {/* Period Tabs */}
        <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#EAEAE7]">
          <button
            onClick={() => setPeriod('7_days')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
              period === '7_days' ? 'bg-[#171717] text-white shadow-xs' : 'text-[#6B6B6B] hover:text-[#171717]'
            }`}
          >
            7 Days
          </button>
          <button
            onClick={() => setPeriod('30_days')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
              period === '30_days' ? 'bg-[#171717] text-white shadow-xs' : 'text-[#6B6B6B] hover:text-[#171717]'
            }`}
          >
            30 Days
          </button>
        </div>
      </div>

      {/* Denominator Transparency Notice */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 flex items-start gap-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="w-8 h-8 rounded-lg bg-[#E4F6EF] flex items-center justify-center shrink-0">
          <Calendar className="w-4 h-4 text-[#0B8062]" />
        </div>
        <div className="text-xs text-[#171717] leading-relaxed">
          <strong className="text-[#171717] block mb-0.5">Logged Days Coverage:</strong>
          Food intake was recorded on <span className="text-[#0B8062] font-bold">{foodLoggedDaysCount}</span> of the last {daysCount} calendar days.
          <span className="text-[#6B6B6B] block text-[11px] mt-0.5">
            Averages below reflect actual logged days only to prevent misleading dilution from unlogged days.
          </span>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <span className="text-[10px] uppercase font-bold text-[#6B6B6B] block">Avg Daily Energy</span>
          <span className="text-xl font-bold text-[#171717] tabular-nums block mt-1">
            {avgCaloriesPerLoggedDay ? `~${formatKcal(avgCaloriesPerLoggedDay)}` : '—'}
          </span>
          <span className="text-[10px] text-[#6B6B6B]">kcal / logged day</span>
        </div>

        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <span className="text-[10px] uppercase font-bold text-[#6B6B6B] block">Avg Daily Protein</span>
          <span className="text-xl font-bold text-[#171717] tabular-nums block mt-1">
            {avgProteinPerLoggedDay ? `${formatGrams(avgProteinPerLoggedDay)}g` : '—'}
          </span>
          <span className="text-[10px] text-[#6B6B6B]">grams / logged day</span>
        </div>

        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <span className="text-[10px] uppercase font-bold text-[#6B6B6B] block">Avg Water Intake</span>
          <span className="text-xl font-bold text-[#171717] tabular-nums block mt-1">
            {avgWaterPerLoggedDay ? `${avgWaterPerLoggedDay}` : '—'}
          </span>
          <span className="text-[10px] text-[#6B6B6B]">ml / logged day</span>
        </div>

        <div className="bg-white border border-[#EAEAE7] rounded-2xl p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <span className="text-[10px] uppercase font-bold text-[#6B6B6B] block">Workouts Logged</span>
          <span className="text-xl font-bold text-[#171717] tabular-nums block mt-1">
            {filteredWorkouts.length}
          </span>
          <span className="text-[10px] text-[#6B6B6B]">{totalWorkoutMinutes} total minutes</span>
        </div>
      </div>

      {/* 30-Day Weight Changes & BMI Trends Line Chart */}
      <WeightBmiLineChart
        weightLogs={chartWeightLogs}
        heightCm={profile?.heightCm || 175}
        currentWeightKg={profile?.weightKg || 70}
        goalWeightKg={targets.goalWeightKg || 68}
        userUnits={profile?.units || 'metric'}
        onUpdateWeight={onQuickLogWeight}
        onQuickLogWeight={onQuickLogWeight}
        onUpdateGoalWeight={onUpdateGoalWeight}
      />

      {/* Dedicated BMI Calculator & Body Metrics Card */}
      <BmiCalculator
        initialHeightCm={profile?.heightCm || 175}
        initialWeightKg={profile?.weightKg || 70}
        units={profile?.units || 'metric'}
        onSaveToProfile={onSaveToProfile}
        onLogWeightEntry={onQuickLogWeight}
        title="Body Mass Index &amp; Target Corridors"
      />

      {/* Most Frequently Logged Foods */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171717]">
          Most Frequently Logged Foods ({period === '7_days' ? 'Past Week' : 'Past Month'})
        </h3>

        {topFoods.length === 0 ? (
          <p className="text-xs text-[#6B6B6B]">No foods logged in this window.</p>
        ) : (
          <div className="space-y-2">
            {topFoods.map(([foodName, count]) => (
              <div key={foodName} className="flex items-center justify-between bg-[#F5F5F3] p-2.5 rounded-xl border border-[#EAEAE7]">
                <span className="text-xs font-semibold text-[#171717] truncate">{foodName}</span>
                <span className="text-xs font-bold text-[#0B8062] tabular-nums shrink-0 ml-2">
                  {count} time{count > 1 ? 's' : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Practical Observation & Continuity */}
      <div className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-2xl p-4 space-y-2 text-xs text-[#171717] leading-relaxed">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#0B8062]">
          Habit Observations
        </h4>
        <p>
          • Logging consistency is the strongest driver of pattern awareness. Weighing once weekly in the morning after waking provides the most stable trend without daily hydration noise.
        </p>
        <p>
          • Missing days are completely natural and do not invalidate your past progress. The next entry picks up right where you leave off.
        </p>
      </div>
    </div>
  );
};
