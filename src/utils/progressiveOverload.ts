import { ExerciseItem, ExerciseSet, WorkoutEntry, WaterUnit } from '../types';

/**
 * Standard conversion utilities for hydration, weights, and distances.
 * Preserves original user reported values and units.
 */
export const WATER_UNIT_CONVERSIONS: Record<WaterUnit, { toMl: number; label: string; step: number }> = {
  ml: { toMl: 1, label: 'Milliliters (ml)', step: 50 },
  l: { toMl: 1000, label: 'Liters (L)', step: 0.1 },
  glasses: { toMl: 250, label: 'Glasses (~250 ml)', step: 1 },
  cups: { toMl: 240, label: 'Standard Cups (240 ml)', step: 0.5 },
  fl_oz: { toMl: 29.5735, label: 'Fluid Ounces (fl oz)', step: 1 },
};

export function convertWaterToMl(amount: number, unit: WaterUnit): number {
  if (isNaN(amount) || amount <= 0) return 0;
  const factor = WATER_UNIT_CONVERSIONS[unit]?.toMl || 1;
  return Math.round(amount * factor);
}

export function convertMlToUnit(ml: number, targetUnit: WaterUnit): number {
  if (isNaN(ml) || ml <= 0) return 0;
  const factor = WATER_UNIT_CONVERSIONS[targetUnit]?.toMl || 1;
  const val = ml / factor;
  return targetUnit === 'ml' ? Math.round(val) : Math.round(val * 10) / 10;
}

export function convertKgToLbs(kg: number): number {
  return Math.round(kg * 2.20462 * 10) / 10;
}

export function convertLbsToKg(lbs: number): number {
  return Math.round((lbs / 2.20462) * 10) / 10;
}

export function convertKmToMiles(km: number): number {
  return Math.round(km * 0.621371 * 100) / 100;
}

export function convertMilesToKm(miles: number): number {
  return Math.round(miles * 1.60934 * 100) / 100;
}

/**
 * Exercise Overload Analysis Result
 */
export interface ProgressiveOverloadResult {
  hasPriorData: boolean;
  exerciseName: string;
  priorDate?: string;
  currentMaxWeightKg: number;
  priorMaxWeightKg?: number;
  weightDifferenceKg?: number;
  currentTotalVolumeKg: number;
  priorTotalVolumeKg?: number;
  volumeDifferenceKg?: number;
  currentTotalReps: number;
  priorTotalReps?: number;
  repsDifference?: number;
  overloadStatus: 'overload_achieved' | 'matched' | 'deload_or_lighter' | 'first_session';
  headline: string;
  comparisonDetails: string;
  suggestion: string;
}

function normalizeExerciseName(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Calculates volume load (sum of weightKg * reps for completed sets).
 * Bodyweight sets contribute based on rep count.
 */
export function calculateExerciseVolume(sets: ExerciseSet[]): { totalVolumeKg: number; totalReps: number; maxWeightKg: number } {
  let totalVolumeKg = 0;
  let totalReps = 0;
  let maxWeightKg = 0;

  for (const s of sets) {
    if (!s.completed && s.completed !== undefined) continue;
    const reps = Number(s.reps) || 0;
    const weight = Number(s.weightKg) || 0;
    totalReps += reps;
    if (weight > maxWeightKg) {
      maxWeightKg = weight;
    }
    totalVolumeKg += reps * weight;
  }

  return {
    totalVolumeKg: Math.round(totalVolumeKg * 10) / 10,
    totalReps,
    maxWeightKg,
  };
}

/**
 * Evaluates progressive overload for a given exercise strictly by comparing
 * against comparable historical workout data on dates strictly before currentWorkoutDate.
 *
 * Rules:
 * 1. Never fabricates historical data.
 * 2. If no comparable prior session exists, explicitly returns first_session status.
 * 3. Keeps suggestions balanced, non-punitive, and focused on technique and recovery.
 */
export function analyzeProgressiveOverload(
  currentExercise: ExerciseItem,
  currentWorkoutDate: string,
  historicalWorkouts: WorkoutEntry[]
): ProgressiveOverloadResult {
  const normCurrent = normalizeExerciseName(currentExercise.name);
  const currentMetrics = calculateExerciseVolume(currentExercise.sets);

  // Filter historical workouts strictly prior to current date
  const priorMatchingSessions: { date: string; exercise: ExerciseItem; metrics: ReturnType<typeof calculateExerciseVolume> }[] = [];

  for (const wo of historicalWorkouts) {
    if (wo.date >= currentWorkoutDate) continue;
    for (const ex of wo.exercises || []) {
      if (normalizeExerciseName(ex.name) === normCurrent) {
        priorMatchingSessions.push({
          date: wo.date,
          exercise: ex,
          metrics: calculateExerciseVolume(ex.sets),
        });
        break;
      }
    }
  }

  // Sort prior sessions by date descending (most recent first)
  priorMatchingSessions.sort((a, b) => b.date.localeCompare(a.date));

  if (priorMatchingSessions.length === 0) {
    return {
      hasPriorData: false,
      exerciseName: currentExercise.name,
      currentMaxWeightKg: currentMetrics.maxWeightKg,
      currentTotalVolumeKg: currentMetrics.totalVolumeKg,
      currentTotalReps: currentMetrics.totalReps,
      overloadStatus: 'first_session',
      headline: 'Baseline Session Established',
      comparisonDetails: 'First time recording this exercise. No earlier comparable session found.',
      suggestion: 'Focus on mastering smooth mechanics, full range of motion, and consistent rest intervals before seeking load increments.',
    };
  }

  const lastSession = priorMatchingSessions[0];
  const prior = lastSession.metrics;

  const weightDiff = Math.round((currentMetrics.maxWeightKg - prior.maxWeightKg) * 10) / 10;
  const volDiff = Math.round((currentMetrics.totalVolumeKg - prior.totalVolumeKg) * 10) / 10;
  const repsDiff = currentMetrics.totalReps - prior.totalReps;

  let overloadStatus: ProgressiveOverloadResult['overloadStatus'] = 'matched';
  let headline = 'Matched Prior Performance';
  let comparisonDetails = '';
  let suggestion = '';

  if (weightDiff > 0) {
    overloadStatus = 'overload_achieved';
    headline = `Load Progression: +${weightDiff} kg vs ${lastSession.date}`;
    comparisonDetails = `Top load increased from ${prior.maxWeightKg} kg to ${currentMetrics.maxWeightKg} kg (${currentMetrics.totalReps} total reps across ${currentExercise.sets.length} sets).`;
    suggestion = 'Great work on increasing load with control. For your next session, consolidate this weight by aiming for 1 additional clean repetition on your working sets before increasing weight again.';
  } else if (weightDiff === 0 && (volDiff > 0 || repsDiff > 0)) {
    overloadStatus = 'overload_achieved';
    headline = `Volume Progression: +${repsDiff > 0 ? `${repsDiff} reps` : `${volDiff} kg volume`}`;
    comparisonDetails = `Completed ${currentMetrics.totalReps} total reps (+${repsDiff}) at ${currentMetrics.maxWeightKg} kg compared to ${prior.totalReps} reps on ${lastSession.date}.`;
    suggestion = 'Excellent work increasing volume density at the same weight. If sets felt stable with 1–2 reps in reserve, you may test a modest +1 to 2 kg increment next time.';
  } else if (weightDiff === 0 && volDiff === 0) {
    overloadStatus = 'matched';
    headline = `Consistency Matched (${lastSession.date})`;
    comparisonDetails = `Identical work volume completed (${currentMetrics.totalReps} reps @ ${currentMetrics.maxWeightKg} kg).`;
    suggestion = 'Maintaining reliable baseline volume stimulates steady muscular conditioning. Keep rest between sets consistent and listen to your body.';
  } else {
    overloadStatus = 'deload_or_lighter';
    headline = `Lighter / Recovery Session (${lastSession.date})`;
    comparisonDetails = `Current total volume was ${currentMetrics.totalVolumeKg} kg (${currentMetrics.maxWeightKg} kg top weight) vs ${prior.totalVolumeKg} kg (${prior.maxWeightKg} kg top weight) previously.`;
    suggestion = 'Lighter sessions, active recovery, and variation in fatigue are natural. Adequate sleep, hydration, and nutrition are the true drivers of adaptation.';
  }

  return {
    hasPriorData: true,
    exerciseName: currentExercise.name,
    priorDate: lastSession.date,
    currentMaxWeightKg: currentMetrics.maxWeightKg,
    priorMaxWeightKg: prior.maxWeightKg,
    weightDifferenceKg: weightDiff,
    currentTotalVolumeKg: currentMetrics.totalVolumeKg,
    priorTotalVolumeKg: prior.totalVolumeKg,
    volumeDifferenceKg: volDiff,
    currentTotalReps: currentMetrics.totalReps,
    priorTotalReps: prior.totalReps,
    repsDifference: repsDiff,
    overloadStatus,
    headline,
    comparisonDetails,
    suggestion,
  };
}
