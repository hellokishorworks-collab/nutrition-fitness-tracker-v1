import { describe, it, expect } from 'vitest';
import {
  calculateBmi,
  calculateBmiImperial,
  getBmiClassification,
  getHealthyWeightRange,
  getBmiGaugePercentage,
  cmToInches,
  inchesToCm,
  kgToLbs,
  lbsToKg,
} from '../utils/bmiCalculations';

describe('bmiCalculations', () => {
  it('computes accurate metric BMI for weightKg first, heightCm second', () => {
    expect(calculateBmi(70, 175)).toBe(22.9);
    expect(calculateBmi(55, 165)).toBe(20.2);
    expect(calculateBmi(90, 170)).toBe(31.1);
  });

  it('returns null for non-positive inputs', () => {
    expect(calculateBmi(0, 175)).toBeNull();
    expect(calculateBmi(70, 0)).toBeNull();
    expect(calculateBmi(-60, 170)).toBeNull();
  });

  it('computes imperial BMI consistent with metric', () => {
    const bmiImp = calculateBmiImperial(154.3, 68.9);
    expect(bmiImp).toBe(22.8);
    expect(calculateBmiImperial(0, 68)).toBeNull();
  });

  it('classifies WHO vs South Asian cutoffs accurately', () => {
    expect(getBmiClassification(24.0, 'who').category).toBe('normal');
    expect(getBmiClassification(24.0, 'asian').category).toBe('overweight');
    expect(getBmiClassification(22.9, 'asian').category).toBe('normal');
    expect(getBmiClassification(27.5, 'asian').category).toBe('obese');
    expect(getBmiClassification(18.0, 'who').category).toBe('underweight');
  });

  it('computes healthy weight corridor and clamps gauge percentage', () => {
    const range = getHealthyWeightRange(175);
    expect(range.minKg).toBe(56.7);
    expect(range.maxKg).toBe(76.3);
    expect(getBmiGaugePercentage(10)).toBe(0);
    expect(getBmiGaugePercentage(25)).toBe(50);
    expect(getBmiGaugePercentage(45)).toBe(100);
  });

  it('round-trips height and weight unit conversions cleanly', () => {
    expect(kgToLbs(70)).toBe(154.3);
    expect(lbsToKg(154.3)).toBe(70);
    expect(cmToInches(175)).toBe(68.9);
    expect(inchesToCm(68.9)).toBe(175);
  });
});
