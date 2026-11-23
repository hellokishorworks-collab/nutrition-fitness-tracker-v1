/**
 * BMI & Body Metric Calculations
 * Complies with WHO and South Asian Population Consensus Guidelines.
 * Copy strictly describes tracking and screening indicators only — no medical diagnosis or outcome claims.
 */

export interface BmiClassification {
  category: 'underweight' | 'normal' | 'overweight' | 'obese';
  label: string;
  color: string;       // Primary text & needle color
  bgColor: string;     // Pill background
  borderColor: string; // Border color
  description: string;
  rangeText: string;
}

export interface HealthyWeightRange {
  minKg: number;
  maxKg: number;
  minLbs: number;
  maxLbs: number;
  rangeLabel: string;
}

export interface WeightGoalProgress {
  percent: number;
  status: 'insufficient_data' | 'maintaining' | 'progress' | 'reached' | 'away';
  label: string;
  deltaKg: number;
}

/**
 * Calculates BMI from weight in kilograms and height in centimeters.
 * Formula: weight (kg) / [height (m)]^2
 */
export function calculateBmi(weightKg: number, heightCm: number): number | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null;
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  return Math.round(bmi * 10) / 10;
}

/**
 * Calculates BMI from weight in pounds and height in inches.
 * Formula: [weight (lbs) * 703] / [height (in)]^2
 */
export function calculateBmiImperial(weightLbs: number, heightInches: number): number | null {
  if (!weightLbs || !heightInches || weightLbs <= 0 || heightInches <= 0) return null;
  const bmi = (weightLbs * 703) / (heightInches * heightInches);
  return Math.round(bmi * 10) / 10;
}

/**
 * Classifies a BMI value into categories.
 * Supports both standard WHO thresholds and Asian/South Asian specific cutoffs.
 */
export function getBmiClassification(bmi: number, standard: 'who' | 'asian' = 'who'): BmiClassification {
  if (standard === 'asian') {
    if (bmi < 18.5) {
      return {
        category: 'underweight',
        label: 'Underweight',
        color: '#2563EB',
        bgColor: '#EFF6FF',
        borderColor: '#BFDBFE',
        description: 'Lower weight relative to height. Emphasize nourishing, nutrient-dense meals.',
        rangeText: '< 18.5',
      };
    }
    if (bmi < 23.0) {
      return {
        category: 'normal',
        label: 'Healthy Weight',
        color: '#0B8062',
        bgColor: '#E4F6EF',
        borderColor: 'rgba(25, 181, 138, 0.3)',
        description: 'Within the optimal reference range for Asian populations.',
        rangeText: '18.5 – 22.9',
      };
    }
    if (bmi < 27.5) {
      return {
        category: 'overweight',
        label: 'Moderate Risk',
        color: '#D97706',
        bgColor: '#FFFBEB',
        borderColor: '#FDE68A',
        description: 'Moderate body mass. Regular daily movement and whole foods sustain balance.',
        rangeText: '23.0 – 27.4',
      };
    }
    return {
      category: 'obese',
      label: 'Higher Risk',
      color: '#DC2626',
      bgColor: '#FEF2F2',
      borderColor: '#FECACA',
      description: 'Higher body mass relative to height. Consider consistent movement and balanced nutrition.',
      rangeText: '≥ 27.5',
    };
  }

  // Standard WHO Cutoffs
  if (bmi < 18.5) {
    return {
      category: 'underweight',
      label: 'Underweight',
      color: '#2563EB',
      bgColor: '#EFF6FF',
      borderColor: '#BFDBFE',
      description: 'Lower mass relative to stature. Consider regular wholesome meals.',
      rangeText: '< 18.5',
    };
  }
  if (bmi < 25.0) {
    return {
      category: 'normal',
      label: 'Normal Weight',
      color: '#0B8062',
      bgColor: '#E4F6EF',
      borderColor: 'rgba(25, 181, 138, 0.3)',
      description: 'Within the standard healthy reference range for adult health.',
      rangeText: '18.5 – 24.9',
    };
  }
  if (bmi < 30.0) {
    return {
      category: 'overweight',
      label: 'Overweight',
      color: '#D97706',
      bgColor: '#FFFBEB',
      borderColor: '#FDE68A',
      description: 'Above the standard reference range. Sustained habits support long-term vitality.',
      rangeText: '25.0 – 29.9',
    };
  }
  return {
    category: 'obese',
    label: 'Obese',
    color: '#DC2626',
    bgColor: '#FEF2F2',
    borderColor: '#FECACA',
    description: 'Higher body mass index. Prioritize steady physical activity and portion awareness.',
    rangeText: '≥ 30.0',
  };
}

/**
 * Calculates healthy weight range for a given height in cm.
 * WHO adult reference: BMI 18.5 – 24.9; South Asian adult reference: BMI 18.5 – 22.9.
 */
export function getHealthyWeightRange(
  heightCm: number,
  standard: 'who' | 'asian' = 'who'
): HealthyWeightRange {
  const heightM = Math.max(1, heightCm) / 100;
  const heightSquared = heightM * heightM;
  const maxBmi = standard === 'asian' ? 22.9 : 24.9;
  const minKg = Math.round(18.5 * heightSquared * 10) / 10;
  const maxKg = Math.round(maxBmi * heightSquared * 10) / 10;
  const minLbs = Math.round(minKg * 2.20462 * 10) / 10;
  const maxLbs = Math.round(maxKg * 2.20462 * 10) / 10;
  return {
    minKg,
    maxKg,
    minLbs,
    maxLbs,
    rangeLabel: standard === 'asian' ? '18.5 – 22.9' : '18.5 – 24.9',
  };
}

/**
 * Honest directional weight goal progress.
 * Never fabricates positive percentages when moving away from the goal.
 */
export function calculateWeightGoalProgress(
  initialWeightKg: number | undefined,
  latestWeightKg: number | undefined,
  goalWeightKg: number | undefined
): WeightGoalProgress {
  if (!initialWeightKg || !latestWeightKg || !goalWeightKg) {
    return { percent: 0, status: 'insufficient_data', label: 'Log weight to track trend', deltaKg: 0 };
  }

  const deltaKg = Math.round((latestWeightKg - initialWeightKg) * 10) / 10;
  const totalNeeded = goalWeightKg - initialWeightKg;

  if (Math.abs(latestWeightKg - goalWeightKg) < 0.15) {
    return { percent: 100, status: 'reached', label: 'At target weight', deltaKg };
  }

  if (Math.abs(totalNeeded) < 0.15) {
    return { percent: 100, status: 'maintaining', label: 'Maintaining range', deltaKg };
  }

  const achieved = latestWeightKg - initialWeightKg;
  const ratio = achieved / totalNeeded;

  if (ratio < 0) {
    return { percent: 0, status: 'away', label: 'Shifted away from target', deltaKg };
  }

  const pct = Math.min(100, Math.max(0, Math.round(ratio * 100)));
  if (pct >= 100) {
    return { percent: 100, status: 'reached', label: 'Target reached', deltaKg };
  }
  return {
    percent: pct,
    status: 'progress',
    label: pct > 0 ? 'Moving toward target' : 'Steady baseline',
    deltaKg,
  };
}

/**
 * Calculates gauge position (0% - 100%) for rendering visual indicator meter.
 * Scales from BMI 15 (0%) to BMI 35 (100%).
 */
export function getBmiGaugePercentage(bmi: number): number {
  const clamped = Math.max(15, Math.min(35, bmi));
  return ((clamped - 15) / (35 - 15)) * 100;
}

// Unit Conversion Helpers
export function cmToInches(cm: number): number {
  return Math.round((cm / 2.54) * 10) / 10;
}

export function inchesToCm(inches: number): number {
  return Math.round(inches * 2.54 * 10) / 10;
}

export function kgToLbs(kg: number): number {
  return Math.round(kg * 2.20462 * 10) / 10;
}

export function lbsToKg(lbs: number): number {
  return Math.round((lbs / 2.20462) * 10) / 10;
}
