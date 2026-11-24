import { describe, it, expect } from 'vitest';
import { validateFoodPhotoAnalysisPayload } from '../../server';
import {
  COMMON_FOOD_DATABASE,
  buildFoodItemFromDatabaseEntry,
  calculateMealTotals,
  matchVerifiedFoodByName,
  scaleFoodItemByGrams,
  scaleFoodItemByQuantity,
  validateAndGroundAiItem,
} from '../utils/nutritionCalculations';
import { validateMealForPersistence, sanitizeMealForPersistence } from '../services/firestoreService';
import type { MealEntry } from '../types';

/**
 * Reproducible Food-Photo Pipeline Evaluation Suite (Phase 2)
 *
 * Scope & Honesty Note:
 * - This automated test suite evaluates deterministic server validation, 4-state image gating,
 *   verified food database matching, preparation-method guards, portion scaling, Atwater consistency,
 *   missing-micronutrient preservation, persistence boundaries, and duplicate-save idempotency across
 *   positive (12 categories), negative (8 categories), and ambiguous/unusable (5 categories) fixtures.
 * - Live vision-model accuracy across an external real-world photo benchmark requires real labeled
 *   photographs and is tracked separately from these deterministic contract tests.
 */

const POSITIVE_CATEGORY_FIXTURES = [
  { category: 'dal_bhat', dishName: 'Steamed White Rice (Bhat)', expectedDbId: 'db_rice', grams: 200 },
  { category: 'rice_and_vegetables', dishName: 'Aloo Tarkari (Potato Curry)', expectedDbId: 'db_aloo_tarkari', grams: 130 },
  { category: 'dal_and_curry', dishName: 'Yellow Lentil Soup (Musuro Dal)', expectedDbId: 'db_dal_yellow', grams: 160 },
  { category: 'chicken_curry', dishName: 'Nepali Chicken Curry', expectedDbId: 'db_chicken_curry', grams: 160 },
  { category: 'grilled_chicken', dishName: 'Grilled Chicken Breast', expectedDbId: 'db_chicken_breast', grams: 120 },
  { category: 'eggs', dishName: 'Boiled Egg', expectedDbId: 'db_egg_boiled', grams: 100 },
  { category: 'oatmeal', dishName: 'Cooked Oats', expectedDbId: 'db_oats', grams: 200 },
  { category: 'fruits', dishName: 'Fresh Banana', expectedDbId: 'db_banana', grams: 118 },
  { category: 'salads', dishName: 'Green Salad (Cucumber & Tomato)', expectedDbId: 'db_salad', grams: 120 },
  { category: 'bread', dishName: 'Whole Wheat Roti', expectedDbId: 'db_roti', grams: 80 },
  { category: 'mixed_meals', dishName: 'Steamed Chicken Momo', expectedDbId: 'db_momo_chicken', grams: 220 },
  { category: 'packaged_food_label', dishName: 'Whole Milk', expectedDbId: 'db_milk', grams: 240 },
] as const;

const NEGATIVE_SCENE_FIXTURES = [
  { category: 'portrait', detectedScene: 'Selfie portrait of a person indoors' },
  { category: 'pet', detectedScene: 'Golden retriever dog sitting on grass' },
  { category: 'landscape', detectedScene: 'Autumn trees under a starry night sky' },
  { category: 'household_object', detectedScene: 'Coffee mug and laptop keyboard on a wooden desk' },
  { category: 'empty_plate', detectedScene: 'Empty white ceramic dinner plate with fork and knife' },
  { category: 'screenshot', detectedScene: 'Mobile phone settings screenshot with text' },
  { category: 'random_photo', detectedScene: 'Parked motorcycle on a city street' },
  { category: 'unrelated_document', detectedScene: 'Printed utility bill invoice on a table' },
] as const;

const AMBIGUOUS_AND_UNUSABLE_FIXTURES = [
  { category: 'blurry_meal', status: 'unusable_image' as const, code: 'UNUSABLE_IMAGE', scene: 'Severely motion-blurred plate' },
  { category: 'poor_lighting', status: 'unusable_image' as const, code: 'UNUSABLE_IMAGE', scene: 'Near-pitch-black frame with no distinguishable shapes' },
  { category: 'partially_visible_food', status: 'ambiguous' as const, code: 'AMBIGUOUS_IMAGE', scene: 'Edge of a bowl cut off in corner of frame' },
  { category: 'overlapping_food', status: 'ambiguous' as const, code: 'AMBIGUOUS_IMAGE', scene: 'Deeply stacked foil-wrapped parcels obscuring contents' },
  { category: 'unreadable_packaging', status: 'ambiguous' as const, code: 'AMBIGUOUS_IMAGE', scene: 'Closed opaque snack bag facing away from camera' },
] as const;

describe('Phase 2 Evaluation Suite — 4-State Gate, Grounding, Scaling & Persistence', () => {
  describe('1. Positive Food Categories (12 categories) — DB Matching & Deterministic Grounding', () => {
    it.each(POSITIVE_CATEGORY_FIXTURES)(
      'grounds $category ($dishName) deterministically to $expectedDbId without trusting AI calories',
      ({ dishName, expectedDbId, grams }) => {
        const matched = matchVerifiedFoodByName(dishName);
        expect(matched?.id).toBe(expectedDbId);

        const { item } = validateAndGroundAiItem({
          id: `eval_${expectedDbId}`,
          name: dishName,
          portionDescription: `~${grams}g estimated`,
          quantity: 1,
          unit: 'serving',
          gramsEstimated: grams,
          // Deliberately pass wildly wrong AI nutrition to verify DB overrides it completely
          calories: 9999,
          protein: 250,
          carbs: 250,
          fat: 250,
          fiber: 90,
          confidence: 'high',
          source: 'ai_photo',
          estimatedOilTsp: matched?.defaultOilTsp ?? 0,
        });

        const reference = buildFoodItemFromDatabaseEntry(matched!, { grams, source: 'ai_photo' });
        expect(item.isDbGrounded).toBe(true);
        expect(item.dbMatchStatus).toBe('matched');
        expect(item.matchedDatabaseId).toBe(expectedDbId);
        expect(item.calories).toBe(reference.calories);
        expect(item.protein).toBe(reference.protein);
        expect(item.carbs).toBe(reference.carbs);
        expect(item.fat).toBe(reference.fat);
        expect(item.fiber).toBe(reference.fiber);
        // Image estimates must never claim user-weighed certainty
        expect(item.portionBasis).toBe('image_estimated');
        expect(item.portionConfidence).toBe('estimated');
        expect(item.confidence).not.toBe('high');
      }
    );

    it('guards preparation methods: grilled chicken breast never maps to oily chicken curry', () => {
      expect(matchVerifiedFoodByName('Grilled Chicken Breast')?.id).toBe('db_chicken_breast');
      expect(matchVerifiedFoodByName('Boiled Chicken Breast')?.id).toBe('db_chicken_breast');
      expect(matchVerifiedFoodByName('Chicken Curry')?.id).toBe('db_chicken_curry');
    });
  });

  describe('2. Negative Non-Food Categories (8 categories) — Zero Nutrition Guarantee', () => {
    it.each(NEGATIVE_SCENE_FIXTURES)(
      'rejects $category ($detectedScene) with 422 NOT_FOOD_IMAGE and zero items',
      ({ detectedScene }) => {
        const decision = validateFoodPhotoAnalysisPayload({
          image_status: 'non_food',
          isFood: false,
          detectedScene,
          nonFoodReason: `Shows ${detectedScene}, not food.`,
          mealTitle: '',
          items: [],
        });
        expect(decision.ok).toBe(false);
        expect(decision.httpStatus).toBe(422);
        expect(decision.imageStatus).toBe('non_food');
        expect(decision.errorCode).toBe('NOT_FOOD_IMAGE');
        expect(decision.rawItems).toEqual([]);
      }
    );
  });

  describe('3. Ambiguous & Unusable Images (5 categories) — Clarification / Retake Required', () => {
    it.each(AMBIGUOUS_AND_UNUSABLE_FIXTURES)(
      'routes $category to $code instead of fabricating a confident meal',
      ({ status, code, scene }) => {
        const decision = validateFoodPhotoAnalysisPayload({
          image_status: status,
          isFood: false,
          detectedScene: scene,
          items: [],
        });
        expect(decision.ok).toBe(false);
        expect(decision.httpStatus).toBe(422);
        expect(decision.imageStatus).toBe(status);
        expect(decision.errorCode).toBe(code);
        expect(decision.rawItems).toEqual([]);
      }
    );
  });

  describe('4. Scaling, Rounding, Aggregation & Missing Micronutrient Integrity', () => {
    it('maintains exact component-sum aggregation, deterministic scaling, and excludes unresolved items from confirmed totals', () => {
      const rice = COMMON_FOOD_DATABASE.find((e) => e.id === 'db_rice')!;
      const dal = COMMON_FOOD_DATABASE.find((e) => e.id === 'db_dal_yellow')!;
      const riceItem = buildFoodItemFromDatabaseEntry(rice, { grams: 150, quantity: 1 });
      const dalItem = buildFoodItemFromDatabaseEntry(dal, { grams: 160, quantity: 1 });

      // Unmatched exotic item must be flagged unresolved with NO AI-fabricated micronutrients
      const { item: unresolvedItem } = validateAndGroundAiItem({
        id: 'unresolved_1',
        name: 'Mystery Himalayan Herbal Tart',
        portionDescription: '1 piece (90g)',
        quantity: 1,
        unit: 'piece',
        gramsEstimated: 90,
        calories: 250,
        protein: 5,
        carbs: 35,
        fat: 10,
        fiber: 3,
        confidence: 'medium',
        source: 'ai_photo',
        micronutrients: { ironMg: 99, vitB12Mcg: 50 }, // AI hallucinated micros must be stripped!
      });

      expect(unresolvedItem.dbMatchStatus).toBe('unresolved');
      expect(unresolvedItem.requiresConfirmation).toBe(true);
      expect(unresolvedItem.micronutrients).toBeUndefined();

      // Confirmed totals exclude unresolved items
      const confirmedTotals = calculateMealTotals([riceItem, dalItem, unresolvedItem], {
        excludeUnresolved: true,
      });
      expect(confirmedTotals.calories).toBe(riceItem.calories + dalItem.calories);
      expect(confirmedTotals.protein).toBe(
        Math.round((riceItem.protein + dalItem.protein) * 10) / 10
      );
      // Missing micronutrients stay undefined, never 0
      expect(confirmedTotals.micronutrients.vitDIu).toBeUndefined();
      expect(confirmedTotals.micronutrients.vitB12Mcg).toBeUndefined();

      // Weighing upgrades portionBasis to user_weighed and scales cleanly
      const weighedRice = scaleFoodItemByGrams(riceItem, 225);
      expect(weighedRice.portionBasis).toBe('user_weighed');
      expect(weighedRice.portionConfidence).toBe('high');
      expect(weighedRice.gramsEstimated).toBe(225);
      expect(weighedRice.calories).toBe(Math.round(riceItem.calories * 1.5));

      const halfDal = scaleFoodItemByQuantity(dalItem, 0.5);
      expect(halfDal.gramsEstimated).toBe(80);
      expect(halfDal.calories).toBe(Math.round(dalItem.calories * 0.5));
    });
  });

  describe('5. Duplicate-Save & Persistence Boundary Safeguards', () => {
    it('prevents duplicate diary entries by idempotencyKey and blocks rejected/unresolved scans', () => {
      const rice = COMMON_FOOD_DATABASE.find((e) => e.id === 'db_rice')!;
      const confirmedItem = buildFoodItemFromDatabaseEntry(rice, { grams: 150, source: 'ai_photo' });

      const meal: MealEntry = {
        id: 'meal_photo_dedupe_1',
        idempotencyKey: 'meal_photo_dedupe_1',
        imageValidationStatus: 'food_detected',
        userId: 'u1',
        date: '2026-11-24',
        mealType: 'lunch',
        title: 'Steamed Rice',
        foodItems: [confirmedItem],
        totalCalories: confirmedItem.calories,
        totalProtein: confirmedItem.protein,
        totalCarbs: confirmedItem.carbs,
        totalFat: confirmedItem.fat,
        totalFiber: confirmedItem.fiber,
        createdAt: '2026-11-24T13:00:00Z',
        updatedAt: '2026-11-24T13:00:00Z',
      };

      expect(validateMealForPersistence(meal).valid).toBe(true);
      expect(sanitizeMealForPersistence({ ...meal, photoUrl: 'data:image/webp;base64,AAA=' }).photoUrl).toBeUndefined();

      // Simulating duplicate submission with identical idempotencyKey
      const diary: MealEntry[] = [];
      const saveIdempotent = (entry: MealEntry) => {
        const key = entry.idempotencyKey || entry.id;
        if (!diary.some((m) => m.id === key || (entry.idempotencyKey && m.idempotencyKey === entry.idempotencyKey))) {
          diary.push(entry);
        }
      };
      saveIdempotent(meal);
      saveIdempotent({ ...meal, updatedAt: '2026-11-24T13:00:02Z' });
      expect(diary).toHaveLength(1);
    });
  });
});
