import { describe, it, expect } from 'vitest';
import {
  calculateMealTotals,
  parseNaturalLanguageMeal,
  searchFoodDatabase,
  validateHealthTargetSafety,
  COMMON_FOOD_DATABASE,
} from '../utils/nutritionCalculations';
import type { FoodItem, UserProfile, UserTargets } from '../types';

describe('nutritionCalculations', () => {
  it('sums macros and rounds micronutrients without floating-point artifacts', () => {
    const items: FoodItem[] = [
      {
        id: '1',
        name: 'Rice',
        portionDescription: '1 bowl',
        quantity: 1,
        unit: 'bowl',
        calories: 195,
        protein: 4.1,
        carbs: 43,
        fat: 0.5,
        fiber: 0.6,
        confidence: 'medium',
        source: 'verified_db',
        micronutrients: { ironMg: 1.2, potassiumMg: 55, sodiumMg: 2 },
      },
      {
        id: '2',
        name: 'Dal',
        portionDescription: '1 katori',
        quantity: 1,
        unit: 'katori',
        calories: 145,
        protein: 8.8,
        carbs: 21,
        fat: 2.6,
        fiber: 4.4,
        confidence: 'medium',
        source: 'verified_db',
        micronutrients: { ironMg: 2.4, potassiumMg: 310, sodiumMg: 240 },
      },
      {
        id: '3',
        name: 'Eggs',
        portionDescription: '2 eggs',
        quantity: 2,
        unit: 'egg',
        calories: 148,
        protein: 12.6,
        carbs: 0.8,
        fat: 10,
        fiber: 0,
        confidence: 'high',
        source: 'verified_db',
        micronutrients: { ironMg: 1.8, vitB12Mcg: 1.0, calciumMg: 56 },
      },
    ];

    const totals = calculateMealTotals(items);
    expect(totals.calories).toBe(488);
    expect(totals.protein).toBe(25.5);
    expect(totals.carbs).toBe(64.8);
    expect(totals.fat).toBe(13.1);
    expect(totals.fiber).toBe(5);
    // Regression check: previously produced 5.3999999999999995
    expect(totals.micronutrients.ironMg).toBe(5.4);
    expect(totals.micronutrients.potassiumMg).toBe(365);
    expect(totals.micronutrients.sodiumMg).toBe(242);
    expect(totals.micronutrients.vitB12Mcg).toBe(1);
  });

  it('searches catalog by English, Nepali Devanagari, and category', () => {
    expect(COMMON_FOOD_DATABASE.length).toBeGreaterThanOrEqual(45);
    expect(searchFoodDatabase('दाल भात').length).toBeGreaterThan(0);
    expect(searchFoodDatabase('momo', 'snack').length).toBeGreaterThanOrEqual(2);
    expect(searchFoodDatabase('momo', 'beverage').length).toBe(0);
  });

  it('parses measured grams with high confidence and flags unknown items', () => {
    const measured = parseNaturalLanguageMeal('200g cooked rice');
    expect(measured.items).toHaveLength(1);
    expect(measured.items[0].gramsEstimated).toBe(200);
    expect(measured.items[0].source).toBe('measured');
    expect(measured.items[0].confidence).toBe('high');

    const unknown = parseNaturalLanguageMeal('mystery space bar');
    expect(unknown.items).toHaveLength(1);
    expect(unknown.items[0].isAmbiguous).toBe(true);
    expect(unknown.items[0].confidence).toBe('estimated');
  });

  it('flags calorie targets below 1800 kcal for under-18 users', () => {
    const baseProfile: UserProfile = {
      uid: 'u1',
      displayName: 'Test',
      email: 't@example.com',
      age: 16,
      isUnder18: true,
      units: 'metric',
      country: 'Nepal',
      timezone: 'Asia/Kathmandu',
      dietaryPreferences: [],
      activityLevel: 'moderately_active',
      healthGoals: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const unsafeTargets: UserTargets = { dailyCalories: 1500, isCustom: true };
    const safeTargets: UserTargets = { dailyCalories: 2100, isCustom: true };

    expect(validateHealthTargetSafety(baseProfile, unsafeTargets).isAgeSafe).toBe(false);
    expect(validateHealthTargetSafety(baseProfile, safeTargets).isAgeSafe).toBe(true);
    expect(validateHealthTargetSafety({ ...baseProfile, isUnder18: false, age: 25 }, unsafeTargets).isAgeSafe).toBe(true);
  });
});
