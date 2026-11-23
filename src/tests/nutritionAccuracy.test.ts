import { describe, it, expect } from 'vitest';
import {
  COMMON_FOOD_DATABASE,
  computeAtwaterCalories,
  parseNaturalLanguageMeal,
  calculateMealTotals,
  buildFoodItemFromDatabaseEntry,
  scaleFoodItemByQuantity,
  scaleFoodItemByGrams,
  matchVerifiedFoodByName,
  validateAndGroundAiItem,
  COOKING_OIL_PER_TSP,
} from '../utils/nutritionCalculations';

describe('Verified Nepali & South Asian Food Database Integrity', () => {
  it('contains >= 65 verified entries covering key Nepali, South Asian, and everyday foods', () => {
    expect(COMMON_FOOD_DATABASE.length).toBeGreaterThanOrEqual(65);
    const ids = new Set(COMMON_FOOD_DATABASE.map((i) => i.id));
    for (const required of [
      'db_dal_bhat',
      'db_rice',
      'db_roti',
      'db_dal_yellow',
      'db_kwati',
      'db_momo_chicken',
      'db_momo_buff',
      'db_momo_veg',
      'db_chicken_breast',
      'db_chicken_curry',
      'db_paneer_plain',
      'db_paneer',
      'db_chiya_milk',
      'db_ghee',
      'db_oil',
      'db_soft_drink',
      'db_chowmein_veg',
      'db_wai_wai',
    ]) {
      expect(ids.has(required)).toBe(true);
    }
  });

  it('enforces <= 3% Available-Carb Atwater consistency and physical bounds on 100% of catalog items', () => {
    for (const item of COMMON_FOOD_DATABASE) {
      // Fiber cannot exceed total carbs
      expect(item.fib, `${item.id} fiber <= carbs`).toBeLessThanOrEqual(item.c + 0.01);
      expect(item.per100g.fib, `${item.id} per100g fiber <= carbs`).toBeLessThanOrEqual(item.per100g.c + 0.01);

      // Sum of macros cannot exceed food mass (with tiny rounding margin)
      const macroSum100g = item.per100g.p + item.per100g.c + item.per100g.f;
      expect(macroSum100g, `${item.id} macro mass <= 100g`).toBeLessThanOrEqual(101);

      // Energy density cannot exceed pure fat ceiling (900 kcal / 100g)
      expect(item.per100g.kcal, `${item.id} <= 900 kcal/100g`).toBeLessThanOrEqual(905);

      // Available-Carb Atwater consistency: 4P + 4*(C - Fib) + 9F + 2Fib
      const expectedKcal = computeAtwaterCalories(item.p, item.c, item.f, item.fib);
      const diff = Math.abs(item.kcal - expectedKcal);
      const pct = expectedKcal > 0 ? diff / expectedKcal : 0;
      expect(
        diff <= 2 || pct <= 0.03,
        `${item.id}: kcal=${item.kcal}, atwater=${expectedKcal}`
      ).toBe(true);
    }
  });
});

describe('Unit-Aware Portion Estimation & Modifier Regressions', () => {
  it('scales "2 pieces chicken momo" using piece weight (22g), not plate weight (220g)', () => {
    const res = parseNaturalLanguageMeal('2 pieces chicken momo');
    expect(res.items).toHaveLength(1);
    expect(res.items[0].gramsEstimated).toBe(44);
    expect(res.items[0].calories).toBeLessThan(120);
    expect(res.items[0].calories).toBeGreaterThan(50);
  });

  it('scales "1 tbsp ghee" to ~13.5g (~122 kcal), not 1 tsp (5g / 45 kcal)', () => {
    const res = parseNaturalLanguageMeal('1 tbsp ghee');
    expect(res.items).toHaveLength(1);
    expect(res.items[0].gramsEstimated).toBe(14);
    expect(res.items[0].fat).toBe(13.5);
    expect(res.items[0].calories).toBe(122);
  });

  it('does NOT double-count ghee in "2 rotis with 1 tsp ghee"', () => {
    const res = parseNaturalLanguageMeal('2 rotis with 1 tsp ghee');
    expect(res.items).toHaveLength(2);
    const ghee = res.items.find((i) => i.matchedDatabaseId === 'db_ghee')!;
    expect(ghee).toBeDefined();
    expect(ghee.gramsEstimated).toBe(5); // 4.5 rounded
    expect(ghee.fat).toBe(4.5);
    expect(ghee.calories).toBe(41); // 40.5 rounded (NOT 94 kcal / 10g fat!)
  });

  it('subtracts actual sugar carbs for "1 cup milk tea without sugar" maintaining Atwater math', () => {
    const withSugar = parseNaturalLanguageMeal('1 cup milk tea').items[0];
    const sugarFree = parseNaturalLanguageMeal('1 cup milk tea without sugar').items[0];
    expect(sugarFree.carbs).toBeCloseTo(withSugar.carbs - 4, 1);
    expect(sugarFree.calories).toBe(
      computeAtwaterCalories(sugarFree.protein, sugarFree.carbs, sugarFree.fat, sugarFree.fiber)
    );
    expect(withSugar.calories - sugarFree.calories).toBe(16);
  });

  it('matches lean "150g boiled chicken breast" instead of oily chicken curry', () => {
    const res = parseNaturalLanguageMeal('150g boiled chicken breast');
    expect(res.items).toHaveLength(1);
    expect(res.items[0].matchedDatabaseId).toBe('db_chicken_breast');
    expect(res.items[0].fat).toBeLessThan(7);
    expect(res.items[0].protein).toBeGreaterThan(40);
  });

  it('distinguishes buff momo, plain paneer, and soft drinks without misattribution', () => {
    const buffAndCoke = parseNaturalLanguageMeal('1 plate buff momo and 1 glass coke');
    expect(buffAndCoke.items).toHaveLength(2);
    expect(buffAndCoke.items[0].matchedDatabaseId).toBe('db_momo_buff');
    expect(buffAndCoke.items[1].matchedDatabaseId).toBe('db_soft_drink');
    expect(buffAndCoke.items[1].protein).toBe(0);
    expect(buffAndCoke.items[1].fat).toBe(0);

    const paneerPiece = parseNaturalLanguageMeal('2 pieces plain paneer').items[0];
    expect(paneerPiece.matchedDatabaseId).toBe('db_paneer_plain');
    expect(paneerPiece.gramsEstimated).toBe(50);
  });

  it('reduces oil fat & calories for "without oil" on oiled dishes', () => {
    const normalDal = parseNaturalLanguageMeal('1 katori yellow dal').items[0];
    const oilFreeDal = parseNaturalLanguageMeal('1 katori yellow dal without oil').items[0];
    expect(oilFreeDal.fat).toBeLessThan(normalDal.fat);
    expect(oilFreeDal.calories).toBeLessThan(normalDal.calories);
    expect(oilFreeDal.estimatedOilTsp).toBe(0);
  });

  it('does not invent protein/fat/fiber for unrecognized items', () => {
    const res = parseNaturalLanguageMeal('1 serving exotic mystery bar');
    expect(res.items).toHaveLength(1);
    expect(res.items[0].isAmbiguous).toBe(true);
    expect(res.items[0].protein).toBe(0);
    expect(res.items[0].fat).toBe(0);
    expect(res.items[0].fiber).toBe(0);
  });
});

describe('Deterministic Micronutrient Scaling & Meal Totals', () => {
  it('scales both macros and micronutrients proportionally on quantity and gram edits', () => {
    const riceEntry = COMMON_FOOD_DATABASE.find((e) => e.id === 'db_rice')!;
    const item = buildFoodItemFromDatabaseEntry(riceEntry, { grams: 150, quantity: 1 });
    expect(item.micronutrients?.ironMg).toBe(1.2);
    expect(item.micronutrients?.potassiumMg).toBe(53);

    const doubled = scaleFoodItemByQuantity(item, 2);
    expect(doubled.gramsEstimated).toBe(300);
    expect(doubled.calories).toBe(item.calories * 2);
    expect(doubled.micronutrients?.ironMg).toBe(2.4);
    expect(doubled.micronutrients?.potassiumMg).toBe(106);

    const weighed = scaleFoodItemByGrams(item, 225);
    expect(weighed.source).toBe('measured');
    expect(weighed.confidence).toBe('high');
    expect(weighed.micronutrients?.ironMg).toBe(1.8);
  });

  it('keeps unknown micronutrients undefined rather than zero in calculateMealTotals', () => {
    const riceEntry = COMMON_FOOD_DATABASE.find((e) => e.id === 'db_rice')!;
    const item = buildFoodItemFromDatabaseEntry(riceEntry, { grams: 150 });
    const totals = calculateMealTotals([item]);
    expect(totals.micronutrients.ironMg).toBe(1.2);
    expect(totals.micronutrients.vitDIu).toBeUndefined();
    expect(totals.micronutrients.vitB12Mcg).toBeUndefined();
  });
});

describe('AI Output Validation & Deterministic DB Grounding', () => {
  it('grounds recognized staples deterministically from verified DB per-100g constants', () => {
    expect(matchVerifiedFoodByName('Steamed White Rice (Bhat)')?.id).toBe('db_rice');
    const { item } = validateAndGroundAiItem({
      id: 'ai_1',
      name: 'Cooked White Rice',
      portionDescription: '1 bowl (200g)',
      quantity: 1,
      unit: 'bowl',
      gramsEstimated: 200,
      calories: 500, // hallucinated high AI kcal!
      protein: 15,   // hallucinated high AI protein!
      carbs: 60,
      fat: 10,
      fiber: 2,
      confidence: 'medium',
      source: 'ai_photo',
      estimatedOilTsp: 0,
    });

    expect(item.isDbGrounded).toBe(true);
    expect(item.matchedDatabaseId).toBe('db_rice');
    // Grounded deterministically to 200g USDA white rice (~250 kcal, 5.4g P, 0.6g F)
    expect(item.protein).toBe(5.4);
    expect(item.fat).toBe(0.6);
    expect(item.calories).toBeLessThan(270);
    expect(item.calories).toBeGreaterThan(235);
  });

  it('applies structured estimatedOilTsp delta when grounding oiled dishes', () => {
    const { item: plainRice } = validateAndGroundAiItem({
      id: 'ai_r1',
      name: 'Cooked White Rice',
      portionDescription: '150g',
      quantity: 1,
      unit: 'bowl',
      gramsEstimated: 150,
      calories: 195,
      protein: 4,
      carbs: 42,
      fat: 0.5,
      fiber: 0.6,
      confidence: 'high',
      source: 'ai_photo',
      estimatedOilTsp: 0,
    });
    const { item: gheeRice } = validateAndGroundAiItem({
      id: 'ai_r2',
      name: 'Cooked White Rice',
      portionDescription: '150g with 1 tsp ghee',
      quantity: 1,
      unit: 'bowl',
      gramsEstimated: 150,
      calories: 235,
      protein: 4,
      carbs: 42,
      fat: 5,
      fiber: 0.6,
      confidence: 'high',
      source: 'ai_photo',
      estimatedOilTsp: 1,
    });
    expect(gheeRice.fat - plainRice.fat).toBeCloseTo(COOKING_OIL_PER_TSP.fat, 1);
    expect(Math.abs((gheeRice.calories - plainRice.calories) - COOKING_OIL_PER_TSP.calories)).toBeLessThanOrEqual(1);
  });

  it('reconciles Atwater mismatches, clamps fiber <= carbs, and caps impossible densities on non-DB AI items', () => {
    const { item, validationNotes } = validateAndGroundAiItem({
      id: 'ai_custom',
      name: 'Artisanal Fusion Quinoa Truffle Bowl',
      portionDescription: '1 bowl (100g)',
      quantity: 1,
      unit: 'bowl',
      gramsEstimated: 100,
      calories: 1400, // impossible > 900 kcal/100g AND mismatches macros
      protein: 10,
      carbs: 20,
      fat: 10,
      fiber: 30, // impossible: fiber > carbs
      confidence: 'high',
      source: 'ai_photo',
    });

    expect(item.isDbGrounded).toBe(false);
    expect(item.fiber).toBeLessThanOrEqual(item.carbs);
    // 10*4 + (20-20)*4 + 10*9 + 20*2 = 40 + 0 + 90 + 40 = 170 kcal
    expect(item.calories).toBe(170);
    expect(item.confidence).toBe('estimated'); // downgraded due to validation corrections
    expect(validationNotes.length).toBeGreaterThanOrEqual(2);
  });
});
