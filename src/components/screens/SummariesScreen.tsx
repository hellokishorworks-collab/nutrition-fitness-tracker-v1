import React, { useState } from 'react';
import { MealEntry, WaterLog, WorkoutEntry, UserTargets } from '../../types';
import { formatKcal, formatGrams } from '../../utils/nutritionCalculations';
import { getTodayDateString, shiftDate, NEPAL_TIMEZONE } from '../../utils/nepalTime';
import { BarChart3, TrendingUp, Calendar, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface SummariesScreenProps {
  meals: MealEntry[];
  waterLogs: WaterLog[];
  workouts: WorkoutEntry[];
  targets: UserTargets;
}

export const SummariesScreen: React.FC<SummariesScreenProps> = ({
  meals,
  waterLogs,
  workouts,
  targets,
}) => {
  const [period, setPeriod] = useState<'7_days' | '30_days'>('7_days');

  const daysCount = period === '7_days' ? 7 : 30;
  const todayStr = getTodayDateString(NEPAL_TIMEZONE);
  const cutoffDateStr = shiftDate(todayStr, -(daysCount - 1));

  // Filter logs within timeframe
  const filteredMeals = meals.filter(m => m.date >= cutoffDateStr && m.date <= todayStr);
  const filteredWater = waterLogs.filter(w => w.date >= cutoffDateStr && w.date <= todayStr);
  const filteredWorkouts = workouts.filter(w => w.date >= cutoffDateStr && w.date <= todayStr);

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
    <div className="max-w-3xl mx-auto px-4 py-4 pb-28">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight">
            Nutrition &amp; Fitness Analytics
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Summaries computed strictly from saved records.
          </p>
        </div>

        {/* Period Tabs */}
        <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setPeriod('7_days')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
              period === '7_days' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            7 Days
          </button>
          <button
            onClick={() => setPeriod('30_days')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
              period === '30_days' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            30 Days
          </button>
        </div>
      </div>

      {/* Denominator Transparency Notice */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 mb-5 flex items-start gap-3">
        <Calendar className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 leading-relaxed">
          <strong className="text-white block mb-0.5">Logged Days Coverage:</strong>
          Food intake was recorded on <span className="text-emerald-400 font-bold">{foodLoggedDaysCount}</span> of the last {daysCount} calendar days.
          <span className="text-slate-400 block text-[11px] mt-0.5">
            Averages below reflect actual logged days only to prevent misleading dilution from unlogged days.
          </span>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Avg Daily Energy</span>
          <span className="text-xl font-bold text-white tabular-nums block mt-1">
            {avgCaloriesPerLoggedDay ? `~${formatKcal(avgCaloriesPerLoggedDay)}` : '—'}
          </span>
          <span className="text-[10px] text-slate-500">kcal / logged day</span>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Avg Daily Protein</span>
          <span className="text-xl font-bold text-white tabular-nums block mt-1">
            {avgProteinPerLoggedDay ? `${formatGrams(avgProteinPerLoggedDay)}g` : '—'}
          </span>
          <span className="text-[10px] text-slate-500">grams / logged day</span>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Avg Water Intake</span>
          <span className="text-xl font-bold text-white tabular-nums block mt-1">
            {avgWaterPerLoggedDay ? `${avgWaterPerLoggedDay}` : '—'}
          </span>
          <span className="text-[10px] text-slate-500">ml / logged day</span>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Workouts Logged</span>
          <span className="text-xl font-bold text-white tabular-nums block mt-1">
            {filteredWorkouts.length}
          </span>
          <span className="text-[10px] text-slate-500">{totalWorkoutMinutes} total minutes</span>
        </div>
      </div>

      {/* Most Frequently Logged Foods */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 md:p-5 mb-5 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          Most Frequently Logged Foods ({period === '7_days' ? 'Past Week' : 'Past Month'})
        </h3>

        {topFoods.length === 0 ? (
          <p className="text-xs text-slate-500">No foods logged in this window.</p>
        ) : (
          <div className="space-y-2">
            {topFoods.map(([foodName, count]) => (
              <div key={foodName} className="flex items-center justify-between bg-slate-950/70 p-2.5 rounded-xl border border-slate-800/60">
                <span className="text-xs font-semibold text-white truncate">{foodName}</span>
                <span className="text-xs font-bold text-emerald-400 tabular-nums shrink-0 ml-2">
                  {count} time{count > 1 ? 's' : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Practical Observation & Continuity */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs text-slate-300 leading-relaxed">
        <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
          Habit Observations
        </h4>
        <p>
          • Logging consistency is the strongest driver of pattern awareness. Aim to log your morning tea or breakfast within 1 hour of waking up.
        </p>
        <p>
          • Missing days are completely natural and do not invalidate your past progress. The next entry picks up right where you leave off.
        </p>
      </div>
    </div>
  );
};
