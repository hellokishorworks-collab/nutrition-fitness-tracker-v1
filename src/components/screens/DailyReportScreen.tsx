import React from 'react';
import { MealEntry, WaterLog, WorkoutEntry, UserTargets } from '../../types';
import { formatKcal, formatGrams } from '../../utils/nutritionCalculations';
import { FileText, ArrowLeft, CheckCircle2, AlertCircle, Sparkles, Shield, Heart } from 'lucide-react';
import { formatDisplayDate, NEPAL_TIMEZONE } from '../../utils/nepalTime';

interface DailyReportScreenProps {
  date: string;
  meals: MealEntry[];
  waterLogs: WaterLog[];
  workouts: WorkoutEntry[];
  targets: UserTargets;
  onBack: () => void;
}

export const DailyReportScreen: React.FC<DailyReportScreenProps> = ({
  date,
  meals,
  waterLogs,
  workouts,
  targets,
  onBack,
}) => {
  const dayMeals = meals.filter(m => m.date === date);
  const dayWater = waterLogs.filter(w => w.date === date);
  const dayWorkouts = workouts.filter(w => w.date === date);

  const totalCalories = dayMeals.reduce((acc, m) => acc + (m.totalCalories || 0), 0);
  const totalProtein = dayMeals.reduce((acc, m) => acc + (m.totalProtein || 0), 0);
  const totalCarbs = dayMeals.reduce((acc, m) => acc + (m.totalCarbs || 0), 0);
  const totalFat = dayMeals.reduce((acc, m) => acc + (m.totalFat || 0), 0);
  const totalFiber = dayMeals.reduce((acc, m) => acc + (m.totalFiber || 0), 0);

  const totalWaterMl = dayWater.reduce((acc, w) => acc + (w.amountMl || 0), 0);
  const totalWorkoutMinutes = dayWorkouts.reduce((acc, w) => acc + (w.durationMinutes || 0), 0);
  const workoutsWithSteps = dayWorkouts.filter(w => w.stepsReported !== undefined);
  const loggedSteps = workoutsWithSteps.length > 0
    ? workoutsWithSteps.reduce((acc, w) => acc + (w.stepsReported || 0), 0)
    : undefined;

  // Data completeness check
  const hasMeals = dayMeals.length > 0;
  const hasWater = dayWater.length > 0;
  const hasActivity = dayWorkouts.length > 0;
  const isComplete = dayMeals.length >= 2 && hasWater;

  // Practical non-punitive suggestions (max 3)
  const suggestions: string[] = [];
  if (totalFiber < (targets.fiberGrams || 28)) {
    suggestions.push('Include an extra serving of seasonal green saag, lentils (dal), or fresh fruit to comfortably reach your fiber benchmark.');
  }
  if (hasWater && totalWaterMl < (targets.waterMl || 3000)) {
    suggestions.push('Keep a water bottle near your desk or drink a full glass of water right after waking up to sustain steady hydration.');
  }
  if (totalProtein < (targets.proteinGrams || 100)) {
    suggestions.push('Consider adding an additional boiled egg, a bowl of chana, or soya chunks with your lunch or evening meal.');
  }
  if (suggestions.length === 0) {
    suggestions.push('Maintain your consistent rhythm with balanced whole foods and enjoyable daily movement.');
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-28">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs text-[#6B6B6B] hover:text-[#171717] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Dashboard</span>
        </button>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#0B8062]">
          Daily Summary &amp; Review
        </span>
        <div className="w-12" />
      </div>

      {/* Main Report Card */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-5 mb-5 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-4">
        <div className="flex items-start justify-between border-b border-[#EAEAE7] pb-3">
          <div>
            <span className="text-[11px] font-semibold text-[#6B6B6B] block">
              {formatDisplayDate(date, NEPAL_TIMEZONE)} · Nepal Time
            </span>
            <h2 className="text-lg md:text-xl font-bold text-[#171717] mt-0.5">
              Daily Health &amp; Intake Summary
            </h2>
          </div>
          <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full ${
            isComplete ? 'bg-[#E4F6EF] text-[#0B8062] border border-[#19B58A]/30' : 'bg-amber-50 text-amber-700 border border-amber-200'
          }`}>
            {isComplete ? 'Complete Log' : 'Provisional Log'}
          </span>
        </div>

        {/* Nutritional Breakdown Table */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="bg-[#F5F5F3] p-3 rounded-xl border border-[#EAEAE7]">
            <span className="text-[11px] text-[#6B6B6B] block">Total Energy</span>
            <span className="text-base font-bold text-[#171717] tabular-nums">
              {formatKcal(totalCalories)} kcal
            </span>
            <span className="text-[10px] text-[#6B6B6B] block mt-0.5">
              of {formatKcal(targets.dailyCalories || 2200)} target
            </span>
          </div>

          <div className="bg-[#F5F5F3] p-3 rounded-xl border border-[#EAEAE7]">
            <span className="text-[11px] text-[#6B6B6B] block">Protein</span>
            <span className="text-base font-bold text-[#171717] tabular-nums">
              {formatGrams(totalProtein)}g
            </span>
            <span className="text-[10px] text-[#6B6B6B] block mt-0.5">
              of {targets.proteinGrams || 120}g target
            </span>
          </div>

          <div className="bg-[#F5F5F3] p-3 rounded-xl border border-[#EAEAE7]">
            <span className="text-[11px] text-[#6B6B6B] block">Dietary Fiber</span>
            <span className="text-base font-bold text-[#171717] tabular-nums">
              {formatGrams(totalFiber)}g
            </span>
            <span className="text-[10px] text-[#6B6B6B] block mt-0.5">
              of {targets.fiberGrams || 30}g target
            </span>
          </div>

          <div className="bg-[#F5F5F3] p-3 rounded-xl border border-[#EAEAE7]">
            <span className="text-[11px] text-[#6B6B6B] block">Hydration</span>
            {hasWater ? (
              <>
                <span className="text-base font-bold text-[#171717] tabular-nums">
                  {totalWaterMl} ml
                </span>
                <span className="text-[10px] text-[#6B6B6B] block mt-0.5">
                  of {targets.waterMl || 3000} ml target
                </span>
              </>
            ) : (
              <>
                <span className="text-xs font-semibold text-[#6B6B6B] block mt-1">
                  Not logged
                </span>
                <span className="text-[10px] text-[#6B6B6B] block mt-0.5">
                  Target: {targets.waterMl || 3000} ml
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Balanced Qualitative Assessment */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 mb-5 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171717] flex items-center gap-1.5">
          <Heart className="w-3.5 h-3.5 text-[#0B8062]" />
          <span>Balanced Assessment &amp; Food Variety</span>
        </h3>

        <div className="space-y-2 text-xs text-[#171717] leading-relaxed">
          <p>
            • <strong className="font-semibold text-[#171717]">Meal Coverage:</strong> Recorded {dayMeals.length} meal(s) across the day.
            {dayMeals.some(m => m.foodItems.some(i => i.name.toLowerCase().includes('dal'))) && ' Great inclusion of traditional lentil soup (dal) supplying plant proteins and micronutrients.'}
          </p>
          <p>
            • <strong className="font-semibold text-[#171717]">Activity &amp; Movement:</strong> {hasActivity ? `Completed ${totalWorkoutMinutes} minutes of recorded activity.` : 'No structured workout was logged for this date.'} {loggedSteps !== undefined ? `Reported step count: ${loggedSteps.toLocaleString()} steps.` : 'Steps were not logged for this date.'}
          </p>
          <p>
            • <strong className="font-semibold text-[#171717]">Hydration:</strong> {hasWater ? `Recorded ${totalWaterMl} ml of fluids.` : 'Hydration was not logged for this date.'}
          </p>
        </div>
      </div>

      {/* Practical Non-Punitive Suggestions for Tomorrow (Max 3) */}
      <div className="bg-white border border-[#EAEAE7] rounded-2xl p-4 md:p-5 mb-5 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171717] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#0B8062]" />
          <span>Practical Priorities for Tomorrow</span>
        </h3>
        <p className="text-[11px] text-[#6B6B6B]">
          Small, actionable habits without punitive scores or calorie restrictions:
        </p>

        <div className="space-y-2 pt-1">
          {suggestions.slice(0, 3).map((sug, idx) => (
            <div key={idx} className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-xl p-3 flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#E4F6EF] text-[#0B8062] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <p className="text-xs text-[#171717] leading-normal">
                {sug}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Honest Boundary Disclaimer */}
      <div className="bg-[#F5F5F3] border border-[#EAEAE7] rounded-2xl p-4 text-[11px] text-[#6B6B6B] space-y-1.5">
        <div className="flex items-center gap-1.5 text-[#171717] font-semibold text-xs">
          <Shield className="w-3.5 h-3.5 text-[#0B8062]" />
          <span>Scientific Boundaries &amp; Integrity</span>
        </div>
        <p>
          This daily summary is derived strictly from your self-reported inputs. It does not constitute medical advice or diagnose nutritional deficiencies. Single-day observations should not be treated as proof of long-term metabolic health.
        </p>
      </div>
    </div>
  );
};
