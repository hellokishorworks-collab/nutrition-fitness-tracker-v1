import React from 'react';
import { MealEntry, WaterLog, WorkoutEntry, UserTargets } from '../../types';
import { formatKcal, formatGrams } from '../../utils/nutritionCalculations';
import { ArrowLeft, AlertCircle, Sparkles, Shield, Heart, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDisplayDate, getTodayDateString, NEPAL_TIMEZONE, shiftDate } from '../../utils/nepalTime';
import { VISUAL_ASSETS } from '../../config/assets';

interface DailyReportScreenProps {
  date: string;
  timezone?: string;
  onSelectDate?: (date: string) => void;
  meals: MealEntry[];
  waterLogs: WaterLog[];
  workouts: WorkoutEntry[];
  targets: UserTargets;
  onBack: () => void;
}

export const DailyReportScreen: React.FC<DailyReportScreenProps> = ({
  date,
  timezone = NEPAL_TIMEZONE,
  onSelectDate,
  meals,
  waterLogs,
  workouts,
  targets,
  onBack,
}) => {
  const todayStr = getTodayDateString(timezone);
  const canStepForward = date < todayStr;

  const dayMeals = meals.filter((m) => m.date === date);
  const dayWater = waterLogs.filter((w) => w.date === date);
  const dayWorkouts = workouts.filter((w) => w.date === date);

  const totalCalories = dayMeals.reduce((acc, m) => acc + (m.totalCalories || 0), 0);
  const totalProtein = dayMeals.reduce((acc, m) => acc + (m.totalProtein || 0), 0);
  const totalCarbs = dayMeals.reduce((acc, m) => acc + (m.totalCarbs || 0), 0);
  const totalFat = dayMeals.reduce((acc, m) => acc + (m.totalFat || 0), 0);
  const totalFiber = dayMeals.reduce((acc, m) => acc + (m.totalFiber || 0), 0);

  const totalWaterMl = dayWater.reduce((acc, w) => acc + (w.amountMl || 0), 0);
  const totalWorkoutMinutes = dayWorkouts.reduce((acc, w) => acc + (w.durationMinutes || 0), 0);
  const workoutsWithSteps = dayWorkouts.filter((w) => w.stepsReported !== undefined);
  const loggedSteps =
    workoutsWithSteps.length > 0
      ? workoutsWithSteps.reduce((acc, w) => acc + (w.stepsReported || 0), 0)
      : undefined;

  const hasMeals = dayMeals.length > 0;
  const hasWater = dayWater.length > 0;
  const hasActivity = dayWorkouts.length > 0;
  const isEmpty = !hasMeals && !hasWater && !hasActivity;
  const isComplete = dayMeals.length >= 2 && hasWater;

  const allDayItems = dayMeals.flatMap((m) => m.foodItems || []);
  const verifiedOrGroundedCount = allDayItems.filter(
    (i) => !i.isAmbiguous && (i.source === 'label' || i.source === 'measured' || i.source === 'verified_db' || i.isDbGrounded)
  ).length;
  const estimatedItemCount = allDayItems.filter((i) => i.confidence === 'estimated' || i.isAmbiguous).length;
  const dayUncertaintyNotes = Array.from(
    new Set(dayMeals.flatMap((m) => m.uncertaintyNotes || []).filter(Boolean))
  ).slice(0, 4);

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
    <div className="max-w-2xl mx-auto px-4 py-4 pb-safe-nav space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink transition cursor-pointer py-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Today</span>
        </button>
        <span className="text-xs font-semibold uppercase tracking-wider text-accent-text">
          Daily Review
        </span>
        {onSelectDate ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectDate(shiftDate(date, -1))}
              aria-label="Previous day"
              className="p-1.5 rounded-lg bg-card border border-line text-ink-muted hover:text-ink cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!canStepForward}
              onClick={() => canStepForward && onSelectDate(shiftDate(date, 1))}
              aria-label="Next day"
              className="p-1.5 rounded-lg bg-card border border-line text-ink-muted hover:text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="w-12" />
        )}
      </div>

      {/* Main Report Card */}
      <div className="kio-card rounded-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
          <div>
            <span className="text-[11px] font-semibold text-ink-muted block">
              {formatDisplayDate(date, timezone)} · {timezone}
            </span>
            <h1 className="font-serif-display text-xl md:text-2xl font-bold text-ink mt-0.5">
              Daily Health &amp; Intake Summary
            </h1>
          </div>
          <span
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-full shrink-0 border ${
              isEmpty
                ? 'bg-subtle text-ink-muted border-line'
                : isComplete
                ? 'bg-accent-soft text-accent-text border-accent/25'
                : 'bg-warn-soft text-warn-text border-warn-line'
            }`}
          >
            {isEmpty ? 'No Logs Yet' : isComplete ? 'Complete Log' : 'Provisional Log'}
          </span>
        </div>

        {/* Nutritional Breakdown Table */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {[
            { label: 'Total Energy', value: `${formatKcal(totalCalories)} kcal`, sub: `of ${formatKcal(targets.dailyCalories || 2200)} target`, dot: 'var(--accent-primary)' },
            { label: 'Protein', value: `${formatGrams(totalProtein)}g`, sub: `of ${targets.proteinGrams || 120}g target`, dot: 'var(--macro-protein)' },
            { label: 'Carbs', value: `${formatGrams(totalCarbs)}g`, sub: `of ${targets.carbsGrams || 250}g target`, dot: 'var(--macro-carbs)' },
            { label: 'Fat', value: `${formatGrams(totalFat)}g`, sub: `of ${targets.fatGrams || 65}g target`, dot: 'var(--macro-fat)' },
            { label: 'Dietary Fiber', value: `${formatGrams(totalFiber)}g`, sub: `of ${targets.fiberGrams || 30}g target`, dot: 'var(--macro-fiber)' },
          ].map((stat) => (
            <div key={stat.label} className="bg-subtle p-3 rounded-2xl border border-line">
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: stat.dot }} aria-hidden="true" />
                {stat.label}
              </span>
              <span className="text-base font-bold text-ink tabular-nums block mt-1">{stat.value}</span>
              <span className="text-[10px] text-ink-muted block mt-0.5">{stat.sub}</span>
            </div>
          ))}

          <div className="bg-subtle p-3 rounded-2xl border border-line">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: 'var(--hydration-blue)' }} aria-hidden="true" />
              Hydration
            </span>
            {hasWater ? (
              <>
                <span className="text-base font-bold text-ink tabular-nums">{totalWaterMl} ml</span>
                <span className="text-[10px] text-ink-muted block mt-0.5">
                  of {targets.waterMl || 3000} ml target
                </span>
              </>
            ) : (
              <>
                <span className="text-xs font-semibold text-ink-muted block mt-1">Not logged</span>
                <span className="text-[10px] text-ink-muted block mt-0.5">
                  Target: {targets.waterMl || 3000} ml
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Balanced Qualitative Assessment */}
      <div className="kio-card rounded-2xl p-4 md:p-5 space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
          <Heart className="w-3.5 h-3.5 text-accent-text" />
          <span>Balanced Assessment &amp; Food Variety</span>
        </h2>

        <div className="space-y-2 text-xs text-ink leading-relaxed">
          <p>
            • <strong className="font-semibold">Meal Coverage:</strong> Recorded {dayMeals.length} meal(s) across the day.
            {dayMeals.some((m) => m.foodItems.some((i) => i.name.toLowerCase().includes('dal'))) &&
              ' Great inclusion of traditional lentil soup (dal) supplying plant proteins and micronutrients.'}
          </p>
          <p>
            • <strong className="font-semibold">Activity &amp; Movement:</strong>{' '}
            {hasActivity
              ? `Completed ${totalWorkoutMinutes} minutes of recorded activity.`
              : 'No structured workout was logged for this date.'}{' '}
            {loggedSteps !== undefined
              ? `Reported step count: ${loggedSteps.toLocaleString()} steps.`
              : 'Steps were not logged for this date.'}
          </p>
          <p>
            • <strong className="font-semibold">Hydration:</strong>{' '}
            {hasWater ? `Recorded ${totalWaterMl} ml of fluids.` : 'Hydration was not logged for this date.'}
          </p>
        </div>
      </div>

      {/* Practical Non-Punitive Suggestions — Botanical Sage Banner */}
      <div className="kio-tip-banner p-4 md:p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-accent-text flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Practical Priorities for Tomorrow</span>
            </h2>
            <p className="text-[11px] text-ink-muted mt-0.5">
              Small, actionable habits without punitive scores or restrictive pressure:
            </p>
          </div>
          <img
            src={VISUAL_ASSETS.banners.healthyTipVeggies}
            alt="Fresh vegetables illustration"
            loading="lazy"
            width={88}
            height={56}
            className="w-20 h-13 object-contain shrink-0 hidden sm:block"
          />
        </div>

        <div className="space-y-2 pt-1">
          {suggestions.slice(0, 3).map((sug, idx) => (
            <div key={idx} className="bg-subtle border border-line rounded-xl p-3 flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-accent-soft text-accent-text text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <p className="text-xs text-ink leading-normal">{sug}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Data Quality & Estimate Transparency */}
      {hasMeals && (
        <div className="kio-card rounded-2xl p-4 md:p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-accent-text" />
              <span>Data Quality &amp; Transparency</span>
            </h2>
            <span className="text-[11px] font-semibold text-accent-text tabular-nums">
              {verifiedOrGroundedCount}/{allDayItems.length} DB/Label grounded
            </span>
          </div>
          {estimatedItemCount > 0 && (
            <p className="text-[11px] text-warn-text bg-warn-soft border border-warn-line rounded-xl px-3 py-2">
              {estimatedItemCount} food item{estimatedItemCount > 1 ? 's were' : ' was'} logged as rough estimates. Weigh portions or verify cooking oil to tighten precision.
            </p>
          )}
          {dayUncertaintyNotes.length > 0 && (
            <div className="text-[11px] text-ink-muted space-y-1">
              {dayUncertaintyNotes.map((note, idx) => (
                <p key={idx}>• {note}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Honest Boundary Disclaimer */}
      <div className="bg-subtle border border-line rounded-2xl p-4 text-[11px] text-ink-muted space-y-1.5">
        <div className="flex items-center gap-1.5 text-ink font-semibold text-xs">
          <Shield className="w-3.5 h-3.5 text-accent-text" />
          <span>Scientific Boundaries &amp; Integrity</span>
        </div>
        <p>
          This daily summary is derived strictly from your self-reported inputs. It does not constitute medical advice or diagnose nutritional deficiencies. Single-day observations should not be treated as proof of long-term metabolic health.
        </p>
      </div>
    </div>
  );
};
