import type { Micronutrients } from '../types';

/**
 * Verified Nepali, South Asian & Everyday Global Food Composition Database
 *
 * Biochemical Energy Convention (Single Source of Truth):
 * - Total Carbohydrates (c) INCLUDES Dietary Fiber (fib), matching USDA FDC,
 *   ICMR-NIN IFCT 2017, and Nepal DFTQC food composition tables.
 * - Available-Carb Atwater Energy:
 *     kcal = 4 * protein + 4 * max(0, carbs - fiber) + 9 * fat + 2 * fiber
 * - Every entry stores canonical per-100g macros/micronutrients, explicit household
 *   unit weights (unitWeights), default cooking oil/sugar baselines, and ingredient
 *   notes so calculations are deterministic and Atwater-consistent.
 */

export type FoodReferenceSource = 'ICMR_IFCT_2017' | 'NEPAL_DFTQC' | 'USDA_FDC' | 'COMPOSITE_RECIPE';

export type FoodCategory =
  | 'staple'
  | 'dal_lentils'
  | 'vegetable'
  | 'meat_protein'
  | 'dairy'
  | 'beverage'
  | 'snack'
  | 'fat_condiment';

export interface FoodIngredientComponent {
  name: string;
  grams: number;
}

export interface RawFoodSpec {
  id: string;
  keywords: string[];
  name: string;
  nepaliName?: string;
  defaultPortion: string;
  grams: number;
  /** Per-100g canonical macronutrients (total carbs includes fiber) */
  per100g: {
    p: number;
    c: number;
    f: number;
    fib: number;
    micros?: Micronutrients;
  };
  /** Explicit household unit weights in grams (singular/plural normalized in engine) */
  unitWeights?: Record<string, number>;
  /** Default teaspoons of cooking oil/ghee already included in defaultPortion */
  defaultOilTsp?: number;
  /** Default teaspoons of added sugar already included in defaultPortion */
  defaultSugarTsp?: number;
  /** Ingredient-level composition for composite home-cooked dishes (for defaultPortion) */
  ingredients?: FoodIngredientComponent[];
  category: FoodCategory;
  referenceSource: FoodReferenceSource;
  preparationAssumption?: string;
}

export interface FoodCompositionEntry {
  id: string;
  keywords: string[];
  name: string;
  nepaliName?: string;
  defaultPortion: string;
  grams: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
  fib: number;
  micros?: Micronutrients;
  per100g: {
    kcal: number;
    p: number;
    c: number;
    f: number;
    fib: number;
    micros?: Micronutrients;
  };
  unitWeights: Record<string, number>;
  defaultOilTsp: number;
  defaultSugarTsp: number;
  ingredients?: FoodIngredientComponent[];
  category: FoodCategory;
  referenceSource: FoodReferenceSource;
  preparationAssumption?: string;
}

/**
 * Standardized cooking fat & sweetener constants (1 tsp = 4.5g oil/ghee = 40.5 kcal; 1 tsp sugar = 4g carbs = 16 kcal)
 */
export const COOKING_OIL_PER_TSP = {
  grams: 4.5,
  fat: 4.5,
  calories: 40.5,
} as const;

export const GHEE_PER_TSP = {
  grams: 4.5,
  fat: 4.5,
  calories: 40.5,
} as const;

export const SUGAR_PER_TSP = {
  grams: 4.0,
  carbs: 4.0,
  calories: 16,
} as const;

/**
 * Available-Carb Atwater energy calculation (kcal):
 *   kcal = 4*P + 4*max(0, C - Fib) + 9*F + 2*Fib
 */
export function computeAtwaterCalories(
  protein: number,
  carbs: number,
  fat: number,
  fiber: number = 0
): number {
  const safeP = Math.max(0, Number.isFinite(protein) ? protein : 0);
  const safeC = Math.max(0, Number.isFinite(carbs) ? carbs : 0);
  const safeF = Math.max(0, Number.isFinite(fat) ? fat : 0);
  const safeFib = Math.min(safeC, Math.max(0, Number.isFinite(fiber) ? fiber : 0));
  const availableCarbs = Math.max(0, safeC - safeFib);
  return Math.round(safeP * 4 + availableCarbs * 4 + safeF * 9 + safeFib * 2);
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

export function scaleMicronutrients(
  micros: Micronutrients | undefined,
  ratio: number
): Micronutrients | undefined {
  if (!micros || !Number.isFinite(ratio) || ratio < 0) return undefined;
  const out: Micronutrients = {};
  let hasAny = false;

  const setDecimal = (key: 'ironMg' | 'zincMg' | 'vitB12Mcg') => {
    const val = micros[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      out[key] = Math.max(0, round1(val * ratio));
      hasAny = true;
    }
  };
  const setWhole = (
    key: 'calciumMg' | 'potassiumMg' | 'magnesiumMg' | 'sodiumMg' | 'vitAIu' | 'vitCMg' | 'vitDIu' | 'folateMcg'
  ) => {
    const val = micros[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      out[key] = Math.max(0, Math.round(val * ratio));
      hasAny = true;
    }
  };

  setDecimal('ironMg');
  setWhole('calciumMg');
  setWhole('potassiumMg');
  setWhole('magnesiumMg');
  setWhole('sodiumMg');
  setDecimal('zincMg');
  setWhole('vitAIu');
  setWhole('vitCMg');
  setWhole('vitDIu');
  setDecimal('vitB12Mcg');
  setWhole('folateMcg');

  return hasAny ? out : undefined;
}

function compileEntry(spec: RawFoodSpec): FoodCompositionEntry {
  const ratio = spec.grams / 100;
  const p = round1(spec.per100g.p * ratio);
  const c = round1(spec.per100g.c * ratio);
  const f = round1(spec.per100g.f * ratio);
  const fib = round1(Math.min(c, spec.per100g.fib * ratio));
  const kcal = computeAtwaterCalories(p, c, f, fib);
  const per100gKcal = computeAtwaterCalories(
    spec.per100g.p,
    spec.per100g.c,
    spec.per100g.f,
    spec.per100g.fib
  );

  return {
    id: spec.id,
    keywords: spec.keywords,
    name: spec.name,
    nepaliName: spec.nepaliName,
    defaultPortion: spec.defaultPortion,
    grams: spec.grams,
    kcal,
    p,
    c,
    f,
    fib,
    micros: scaleMicronutrients(spec.per100g.micros, ratio),
    per100g: {
      kcal: per100gKcal,
      p: spec.per100g.p,
      c: spec.per100g.c,
      f: spec.per100g.f,
      fib: spec.per100g.fib,
      micros: spec.per100g.micros,
    },
    unitWeights: {
      serving: spec.grams,
      portion: spec.grams,
      ...(spec.unitWeights || {}),
    },
    defaultOilTsp: spec.defaultOilTsp ?? 0,
    defaultSugarTsp: spec.defaultSugarTsp ?? 0,
    ingredients: spec.ingredients,
    category: spec.category,
    referenceSource: spec.referenceSource,
    preparationAssumption: spec.preparationAssumption,
  };
}

const RAW_FOOD_SPECS: RawFoodSpec[] = [
  // =========================================================================
  // STAPLES, GRAINS, BREADS & NOODLES
  // =========================================================================
  {
    id: 'db_dal_bhat',
    keywords: ['dal bhat', 'daal bhaat', 'dal bhat tarkari', 'dal-bhat', 'nepali thali', 'bhat tarkari', 'thali'],
    name: 'Dal Bhat Tarkari (Standard Plate)',
    nepaliName: 'दाल भात तरकारी',
    defaultPortion: '1 full traditional thali (rice, dal, aloo saag tarkari, achar)',
    grams: 480,
    per100g: {
      p: 3.4,
      c: 20.6,
      f: 2.3,
      fib: 1.9,
      micros: { ironMg: 0.8, calciumMg: 18, potassiumMg: 115, magnesiumMg: 22, sodiumMg: 125, vitCMg: 4 },
    },
    unitWeights: { thali: 480, plate: 480, half_plate: 240 },
    defaultOilTsp: 1.5,
    ingredients: [
      { name: 'Cooked White Rice', grams: 220 },
      { name: 'Yellow Musuro Dal', grams: 140 },
      { name: 'Seasonal Aloo Saag Tarkari', grams: 100 },
      { name: 'Tomato Sesame Achar', grams: 20 },
    ],
    category: 'staple',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Includes ~1.5 katori rice, 1 katori dal, seasonal tarkari, achar, and ~1.5 tsp mustard oil.',
  },
  {
    id: 'db_rice',
    keywords: ['white rice', 'cooked rice', 'steamed rice', 'bhat', 'bhaat', 'chamal', 'plain rice', 'rice'],
    name: 'Cooked White Rice (Bhat)',
    nepaliName: 'भात',
    defaultPortion: '1 medium katori / bowl (150g cooked)',
    grams: 150,
    per100g: {
      p: 2.7,
      c: 28.2,
      f: 0.3,
      fib: 0.4,
      micros: { ironMg: 0.8, calciumMg: 10, potassiumMg: 35, magnesiumMg: 12, sodiumMg: 1 },
    },
    unitWeights: { katori: 150, bowl: 160, cup: 158, plate: 250, spoon: 20, tbsp: 15 },
    defaultOilTsp: 0,
    category: 'staple',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Steamed in water without added salt or oil.',
  },
  {
    id: 'db_brown_rice',
    keywords: ['brown rice', 'brown bhat'],
    name: 'Cooked Brown Rice',
    nepaliName: 'ब्राउन राइस',
    defaultPortion: '1 medium katori (150g cooked)',
    grams: 150,
    per100g: {
      p: 2.7,
      c: 25.6,
      f: 1.0,
      fib: 1.8,
      micros: { ironMg: 0.6, calciumMg: 10, potassiumMg: 86, magnesiumMg: 43, sodiumMg: 4 },
    },
    unitWeights: { katori: 150, bowl: 160, cup: 195, plate: 250 },
    defaultOilTsp: 0,
    category: 'staple',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Boiled whole-grain brown rice without added oil.',
  },
  {
    id: 'db_pulao',
    keywords: ['pulao', 'veg pulao', 'jeera rice', 'pilaf', 'pulau'],
    name: 'Spiced Veg Pulao / Jeera Rice',
    nepaliName: 'पुलाउ',
    defaultPortion: '1 bowl (200g)',
    grams: 200,
    per100g: {
      p: 3.1,
      c: 26.5,
      f: 3.8,
      fib: 1.6,
      micros: { ironMg: 0.9, calciumMg: 16, potassiumMg: 75, sodiumMg: 190 },
    },
    unitWeights: { katori: 160, bowl: 200, plate: 280, cup: 175 },
    defaultOilTsp: 1.5,
    ingredients: [
      { name: 'Basmati Rice (cooked)', grams: 165 },
      { name: 'Mixed Peas & Carrots', grams: 28 },
      { name: 'Ghee / Oil', grams: 7 },
    ],
    category: 'staple',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Cooked aromatic rice tempered with cumin, mixed vegetables, and ~1.5 tsp ghee/oil.',
  },
  {
    id: 'db_fried_rice',
    keywords: ['fried rice', 'veg fried rice', 'egg fried rice', 'chicken fried rice'],
    name: 'Nepali-Style Fried Rice',
    nepaliName: 'फ्राइड राइस',
    defaultPortion: '1 plate (250g)',
    grams: 250,
    per100g: {
      p: 4.5,
      c: 25.8,
      f: 5.2,
      fib: 1.5,
      micros: { ironMg: 1.0, calciumMg: 22, potassiumMg: 95, sodiumMg: 310 },
    },
    unitWeights: { bowl: 200, plate: 250, half_plate: 125 },
    defaultOilTsp: 2.0,
    ingredients: [
      { name: 'Cooked Rice', grams: 185 },
      { name: 'Stir-fried Vegetables / Egg', grams: 55 },
      { name: 'Cooking Oil & Soy Seasoning', grams: 10 },
    ],
    category: 'staple',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Wok-fried rice with mixed vegetables, soy sauce, and ~2 tsp cooking oil.',
  },
  {
    id: 'db_chiura',
    keywords: ['chiura', 'beaten rice', 'poha', 'baji', 'flattened rice'],
    name: 'Beaten Rice (Chiura / Baji)',
    nepaliName: 'चिउरा',
    defaultPortion: '1 katori / bowl (60g dry)',
    grams: 60,
    per100g: {
      p: 6.6,
      c: 77.3,
      f: 1.2,
      fib: 2.8,
      micros: { ironMg: 5.2, calciumMg: 20, potassiumMg: 135, magnesiumMg: 48, sodiumMg: 8 },
    },
    unitWeights: { katori: 60, bowl: 60, cup: 75, handful: 30, plate: 90 },
    defaultOilTsp: 0,
    category: 'staple',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Dry crisp beaten rice without frying.',
  },
  {
    id: 'db_bhuja',
    keywords: ['bhuja', 'puffed rice', 'murmura', 'muri'],
    name: 'Puffed Rice (Bhuja / Murmura)',
    nepaliName: 'भुजा',
    defaultPortion: '1 bowl (30g)',
    grams: 30,
    per100g: {
      p: 7.5,
      c: 82.0,
      f: 0.9,
      fib: 1.7,
      micros: { ironMg: 4.5, calciumMg: 16, potassiumMg: 110, sodiumMg: 12 },
    },
    unitWeights: { bowl: 30, cup: 25, handful: 15, katori: 25 },
    defaultOilTsp: 0,
    category: 'staple',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Dry puffed rice without oil.',
  },
  {
    id: 'db_dhindo',
    keywords: ['dhindo', 'dindo', 'millet dhindo', 'buckwheat dhindo', 'kodo ko dhindo', 'phapar ko dhindo'],
    name: 'Traditional Dhindo (Millet / Buckwheat)',
    nepaliName: 'ढिँडो',
    defaultPortion: '1 serving (200g cooked)',
    grams: 200,
    per100g: {
      p: 3.1,
      c: 24.5,
      f: 0.8,
      fib: 2.8,
      micros: { ironMg: 1.8, calciumMg: 65, potassiumMg: 140, magnesiumMg: 38, sodiumMg: 5 },
    },
    unitWeights: { bowl: 200, plate: 250 },
    defaultOilTsp: 0,
    category: 'staple',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Millet/buckwheat flour stirred in boiling water without added ghee.',
  },
  {
    id: 'db_roti',
    keywords: ['roti', 'chapati', 'phulka', 'flatbread', 'rotis', 'chapatis', 'whole wheat roti', 'wheat roti', 'plain roti'],
    name: 'Whole Wheat Roti / Chapati',
    nepaliName: 'रोटी',
    defaultPortion: '1 piece (40g)',
    grams: 40,
    per100g: {
      p: 8.6,
      c: 55.8,
      f: 2.5,
      fib: 7.2,
      micros: { ironMg: 3.0, calciumMg: 26, potassiumMg: 195, magnesiumMg: 78, sodiumMg: 6 },
    },
    unitWeights: { piece: 40, roti: 40, chapati: 40 },
    defaultOilTsp: 0,
    category: 'staple',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Tawa-toasted 100% whole wheat flour without brushed ghee.',
  },
  {
    id: 'db_paratha',
    keywords: ['plain paratha', 'paratha', 'oil roti', 'parathas'],
    name: 'Plain Paratha (Pan-fried)',
    nepaliName: 'पराठा',
    defaultPortion: '1 piece (65g)',
    grams: 65,
    per100g: {
      p: 7.0,
      c: 44.5,
      f: 14.5,
      fib: 5.0,
      micros: { ironMg: 2.4, calciumMg: 24, potassiumMg: 155, sodiumMg: 175 },
    },
    unitWeights: { piece: 65, paratha: 65 },
    defaultOilTsp: 1.5,
    category: 'staple',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Whole wheat paratha pan-fried with ~1.5 tsp oil or ghee.',
  },
  {
    id: 'db_aloo_paratha',
    keywords: ['aloo paratha', 'alu paratha', 'stuffed paratha'],
    name: 'Aloo Paratha (Potato Stuffed)',
    nepaliName: 'आलु पराठा',
    defaultPortion: '1 piece (110g)',
    grams: 110,
    per100g: {
      p: 5.2,
      c: 37.8,
      f: 10.5,
      fib: 4.2,
      micros: { ironMg: 1.8, calciumMg: 22, potassiumMg: 245, sodiumMg: 215, vitCMg: 5 },
    },
    unitWeights: { piece: 110, paratha: 110 },
    defaultOilTsp: 2.0,
    ingredients: [
      { name: 'Whole Wheat Dough', grams: 50 },
      { name: 'Spiced Mashed Potato', grams: 50 },
      { name: 'Ghee / Oil', grams: 10 },
    ],
    category: 'staple',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Stuffed whole wheat paratha pan-fried with ~2 tsp oil or ghee.',
  },
  {
    id: 'db_puri',
    keywords: ['puri', 'poori', 'puris'],
    name: 'Deep-Fried Puri',
    nepaliName: 'पुरी',
    defaultPortion: '1 piece (30g)',
    grams: 30,
    per100g: {
      p: 7.4,
      c: 47.0,
      f: 19.0,
      fib: 4.5,
      micros: { ironMg: 2.2, calciumMg: 20, potassiumMg: 140, sodiumMg: 140 },
    },
    unitWeights: { piece: 30, puri: 30 },
    defaultOilTsp: 1.0,
    category: 'staple',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Deep-fried whole wheat bread puff (~1 tsp absorbed oil per piece).',
  },
  {
    id: 'db_naan',
    keywords: ['naan', 'plain naan', 'butter naan', 'garlic naan'],
    name: 'Tandoori Naan',
    nepaliName: 'नान',
    defaultPortion: '1 piece (90g)',
    grams: 90,
    per100g: {
      p: 8.8,
      c: 50.5,
      f: 6.2,
      fib: 2.2,
      micros: { ironMg: 2.6, calciumMg: 68, potassiumMg: 120, sodiumMg: 420 },
    },
    unitWeights: { piece: 90, naan: 90 },
    defaultOilTsp: 0.5,
    category: 'staple',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Refined flour flatbread baked in tandoor with light brush of butter/ghee.',
  },
  {
    id: 'db_bread',
    keywords: ['bread', 'slice of bread', 'toast', 'pauroti', 'breads', 'brown bread', 'whole wheat toast'],
    name: 'Bread Slice (Brown or White)',
    nepaliName: 'पाउरोटी',
    defaultPortion: '1 slice (30g)',
    grams: 30,
    per100g: {
      p: 8.8,
      c: 47.5,
      f: 3.3,
      fib: 4.0,
      micros: { ironMg: 2.7, calciumMg: 105, potassiumMg: 165, sodiumMg: 460 },
    },
    unitWeights: { slice: 30, piece: 30 },
    defaultOilTsp: 0,
    category: 'staple',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Standard bakery bread slice without butter or jam.',
  },
  {
    id: 'db_oats',
    keywords: ['oats', 'oatmeal', 'porridge', 'cooked oats', 'rolled oats', 'oatmeal bowl'],
    name: 'Cooked Oatmeal (with milk)',
    nepaliName: 'ओट्स',
    defaultPortion: '1 bowl (180g)',
    grams: 180,
    per100g: {
      p: 4.2,
      c: 16.8,
      f: 2.1,
      fib: 2.4,
      micros: { ironMg: 1.0, calciumMg: 68, potassiumMg: 135, magnesiumMg: 34, sodiumMg: 38 },
    },
    unitWeights: { bowl: 180, cup: 200, katori: 160 },
    defaultOilTsp: 0,
    category: 'staple',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Rolled oats simmered with milk, no added refined sugar.',
  },
  {
    id: 'db_chowmein_veg',
    keywords: ['veg chowmein', 'vegetable chowmein', 'chowmein', 'chaumin', 'noodles'],
    name: 'Nepali Veg Chowmein',
    nepaliName: 'भेज चाउमिन',
    defaultPortion: '1 plate (240g)',
    grams: 240,
    per100g: {
      p: 4.6,
      c: 26.0,
      f: 6.0,
      fib: 2.4,
      micros: { ironMg: 1.2, calciumMg: 28, potassiumMg: 120, sodiumMg: 385, vitCMg: 8 },
    },
    unitWeights: { plate: 240, half_plate: 120, bowl: 200 },
    defaultOilTsp: 2.5,
    ingredients: [
      { name: 'Boiled Wheat Noodles', grams: 155 },
      { name: 'Cabbage, Carrot & Onion', grams: 72 },
      { name: 'Oil & Soy Sauce', grams: 13 },
    ],
    category: 'snack',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Stir-fried noodles with cabbage, carrots, soy sauce, and ~2.5 tsp oil.',
  },
  {
    id: 'db_chowmein_chicken',
    keywords: ['chicken chowmein', 'chicken chaumin', 'buff chowmein'],
    name: 'Chicken / Buff Chowmein',
    nepaliName: 'चिकेन चाउमिन',
    defaultPortion: '1 plate (260g)',
    grams: 260,
    per100g: {
      p: 8.8,
      c: 23.0,
      f: 6.4,
      fib: 2.0,
      micros: { ironMg: 1.4, calciumMg: 26, potassiumMg: 155, sodiumMg: 410 },
    },
    unitWeights: { plate: 260, half_plate: 130, bowl: 210 },
    defaultOilTsp: 2.5,
    category: 'snack',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Stir-fried noodles with shredded meat, vegetables, soy sauce, and ~2.5 tsp oil.',
  },
  {
    id: 'db_thukpa',
    keywords: ['thukpa', 'veg thukpa', 'chicken thukpa', 'noodle soup'],
    name: 'Nepali Thukpa (Noodle Soup)',
    nepaliName: 'थुक्पा',
    defaultPortion: '1 large bowl (350g)',
    grams: 350,
    per100g: {
      p: 4.2,
      c: 15.2,
      f: 2.4,
      fib: 1.5,
      micros: { ironMg: 0.9, calciumMg: 22, potassiumMg: 135, sodiumMg: 320, vitCMg: 6 },
    },
    unitWeights: { bowl: 350, plate: 350 },
    defaultOilTsp: 1.0,
    category: 'staple',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Hot spiced noodle broth with vegetables/meat and ~1 tsp oil.',
  },
  {
    id: 'db_wai_wai',
    keywords: ['wai wai', 'waiwai', 'instant noodles', 'chau chau', 'chauchau', 'ramen'],
    name: 'Wai Wai / Instant Noodles (1 Pack)',
    nepaliName: 'वाइवाइ चाउचाउ',
    defaultPortion: '1 pack (75g dry)',
    grams: 75,
    per100g: {
      p: 9.2,
      c: 62.5,
      f: 18.8,
      fib: 3.0,
      micros: { ironMg: 2.8, calciumMg: 32, potassiumMg: 160, sodiumMg: 1450 },
    },
    unitWeights: { pack: 75, packet: 75, piece: 75, bowl: 75 },
    defaultOilTsp: 0,
    category: 'snack',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Standard 75g pre-fried instant noodle packet with seasoning sachet.',
  },

  // =========================================================================
  // DAL, LENTILS & LEGUMES
  // =========================================================================
  {
    id: 'db_dal_yellow',
    keywords: ['yellow dal', 'musuro dal', 'musuro', 'lentil soup', 'dal', 'daal'],
    name: 'Cooked Lentil Soup (Yellow Musuro Dal)',
    nepaliName: 'मुसुरोको दाल',
    defaultPortion: '1 katori / bowl (160g)',
    grams: 160,
    per100g: {
      p: 5.5,
      c: 13.5,
      f: 1.6,
      fib: 2.8,
      micros: { ironMg: 1.5, calciumMg: 18, potassiumMg: 195, magnesiumMg: 24, sodiumMg: 155, folateMcg: 75 },
    },
    unitWeights: { katori: 160, bowl: 180, cup: 180 },
    defaultOilTsp: 0.5,
    ingredients: [
      { name: 'Boiled Red Lentils (watery soup)', grams: 157 },
      { name: 'Mustard Oil / Ghee Tempering', grams: 2.5 },
    ],
    category: 'dal_lentils',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Home-style lentil soup tempered with garlic, cumin, and ~0.5 tsp oil.',
  },
  {
    id: 'db_dal_black',
    keywords: ['kalo dal', 'black dal', 'maas ko dal', 'urad dal', 'maas dal'],
    name: 'Black Lentil Soup (Kalo Maas Dal)',
    nepaliName: 'कालो मासको दाल',
    defaultPortion: '1 katori / bowl (160g)',
    grams: 160,
    per100g: {
      p: 6.4,
      c: 15.2,
      f: 1.8,
      fib: 3.6,
      micros: { ironMg: 1.9, calciumMg: 38, potassiumMg: 215, magnesiumMg: 36, sodiumMg: 165, folateMcg: 88 },
    },
    unitWeights: { katori: 160, bowl: 180, cup: 180 },
    defaultOilTsp: 0.5,
    category: 'dal_lentils',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Slow-cooked black lentils tempered with jimbu and ~0.5 tsp ghee/oil.',
  },
  {
    id: 'db_dal_rahar',
    keywords: ['rahar dal', 'toor dal', 'arhar dal', 'rahar'],
    name: 'Rahar Dal (Pigeon Pea Soup)',
    nepaliName: 'रहरको दाल',
    defaultPortion: '1 katori / bowl (160g)',
    grams: 160,
    per100g: {
      p: 5.8,
      c: 14.5,
      f: 1.5,
      fib: 3.0,
      micros: { ironMg: 1.4, calciumMg: 24, potassiumMg: 200, sodiumMg: 155, folateMcg: 84 },
    },
    unitWeights: { katori: 160, bowl: 180, cup: 180 },
    defaultOilTsp: 0.5,
    category: 'dal_lentils',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Pigeon pea soup tempered with turmeric, cumin, and ~0.5 tsp oil.',
  },
  {
    id: 'db_kwati',
    keywords: ['kwati', 'quati', 'mixed bean soup', 'sprouted beans'],
    name: 'Kwati (Sprouted Mixed Nine-Bean Soup)',
    nepaliName: 'क्वाँटी',
    defaultPortion: '1 bowl (180g cooked)',
    grams: 180,
    per100g: {
      p: 6.9,
      c: 17.5,
      f: 1.8,
      fib: 4.4,
      micros: { ironMg: 2.2, calciumMg: 48, potassiumMg: 255, magnesiumMg: 42, sodiumMg: 175, folateMcg: 85 },
    },
    unitWeights: { katori: 160, bowl: 180, cup: 190 },
    defaultOilTsp: 0.5,
    category: 'dal_lentils',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Sprouted legumes boiled and tempered with jwano, garlic, and ~0.5 tsp mustard oil.',
  },
  {
    id: 'db_chana',
    keywords: ['chana tarkari', 'chana curry', 'chana', 'chickpeas', 'boiled chana', 'kabuli chana', 'kala chana'],
    name: 'Spiced Chana Curry (Chickpeas)',
    nepaliName: 'चना',
    defaultPortion: '1 bowl (150g)',
    grams: 150,
    per100g: {
      p: 7.0,
      c: 21.8,
      f: 3.2,
      fib: 5.6,
      micros: { ironMg: 2.1, calciumMg: 42, potassiumMg: 270, magnesiumMg: 36, sodiumMg: 210, folateMcg: 120 },
    },
    unitWeights: { katori: 140, bowl: 150, cup: 165, plate: 180 },
    defaultOilTsp: 1.0,
    category: 'dal_lentils',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Boiled chickpeas simmered in onion-tomato gravy with ~1 tsp oil.',
  },
  {
    id: 'db_bhatmas',
    keywords: ['bhatmas', 'roasted soybean', 'bhatmas sandheko', 'soybeans', 'roasted bhatmas'],
    name: 'Roasted Bhatmas (Soybeans)',
    nepaliName: 'भटमास',
    defaultPortion: '1 handful / small katori (50g)',
    grams: 50,
    per100g: {
      p: 36.5,
      c: 30.2,
      f: 19.6,
      fib: 9.3,
      micros: { ironMg: 8.4, calciumMg: 260, potassiumMg: 1360, magnesiumMg: 228, sodiumMg: 12 },
    },
    unitWeights: { handful: 30, katori: 50, bowl: 75, spoon: 12, tbsp: 12 },
    defaultOilTsp: 0,
    category: 'dal_lentils',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Dry-roasted whole soybeans, rich in complete plant protein.',
  },
  {
    id: 'db_rajma',
    keywords: ['rajma', 'rajma curry', 'kidney beans'],
    name: 'Rajma Curry (Kidney Beans)',
    nepaliName: 'राजमा',
    defaultPortion: '1 bowl (160g)',
    grams: 160,
    per100g: {
      p: 7.4,
      c: 21.5,
      f: 2.5,
      fib: 5.8,
      micros: { ironMg: 2.1, calciumMg: 36, potassiumMg: 305, magnesiumMg: 38, sodiumMg: 215, folateMcg: 100 },
    },
    unitWeights: { katori: 150, bowl: 160, cup: 175 },
    defaultOilTsp: 1.0,
    category: 'dal_lentils',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Slow-simmered kidney beans in tomato-onion gravy with ~1 tsp oil.',
  },
  {
    id: 'db_soya_chunks',
    keywords: ['soya chunks', 'nutrela', 'soya tarkari', 'soya bodi', 'soya chunk', 'masyaura'],
    name: 'Cooked Soya Chunks Curry (Nutrela)',
    nepaliName: 'सोया चंक्स',
    defaultPortion: '1 bowl (140g cooked)',
    grams: 140,
    per100g: {
      p: 16.0,
      c: 10.5,
      f: 2.8,
      fib: 4.1,
      micros: { ironMg: 3.4, calciumMg: 72, potassiumMg: 300, sodiumMg: 230 },
    },
    unitWeights: { katori: 130, bowl: 140, cup: 150 },
    defaultOilTsp: 1.0,
    category: 'dal_lentils',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Hydrated soy chunks cooked in spiced onion-tomato gravy with ~1 tsp oil.',
  },

  // =========================================================================
  // VEGETABLES & TARKARIS
  // =========================================================================
  {
    id: 'db_aloo_tarkari',
    keywords: ['aloo tarkari', 'potato curry', 'aloo curry', 'alu tarkari', 'tarkari', 'aloo'],
    name: 'Spiced Potato Tarkari (Aloo Tarkari)',
    nepaliName: 'आलु तरकारी',
    defaultPortion: '1 small bowl (130g)',
    grams: 130,
    per100g: {
      p: 2.1,
      c: 17.2,
      f: 3.4,
      fib: 2.4,
      micros: { ironMg: 0.8, calciumMg: 16, potassiumMg: 295, sodiumMg: 195, vitCMg: 11 },
    },
    unitWeights: { katori: 130, bowl: 140, cup: 150 },
    defaultOilTsp: 1.0,
    category: 'vegetable',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Simmered potatoes with cumin, turmeric, tomato, and ~1 tsp oil.',
  },
  {
    id: 'db_saag',
    keywords: ['rayo ko saag', 'saag', 'spinach', 'mustard greens', 'palungo', 'rayo'],
    name: 'Green Saag (Mustard Greens / Spinach)',
    nepaliName: 'साग',
    defaultPortion: '1 serving (100g cooked)',
    grams: 100,
    per100g: {
      p: 2.8,
      c: 4.8,
      f: 3.5,
      fib: 3.0,
      micros: { ironMg: 2.2, calciumMg: 120, potassiumMg: 290, sodiumMg: 160, vitAIu: 1800, vitCMg: 25 },
    },
    unitWeights: { katori: 100, bowl: 110, cup: 120 },
    defaultOilTsp: 0.75,
    category: 'vegetable',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Wilted greens with garlic, dry chili, and ~0.75 tsp mustard oil.',
  },
  {
    id: 'db_cauli_aloo',
    keywords: ['cauli aloo', 'cauliflower', 'gobi aloo', 'cauli tarkari', 'kauli'],
    name: 'Cauliflower & Potato Curry (Cauli Aloo)',
    nepaliName: 'काउली आलु तरकारी',
    defaultPortion: '1 bowl (140g)',
    grams: 140,
    per100g: {
      p: 2.3,
      c: 12.0,
      f: 3.1,
      fib: 2.7,
      micros: { ironMg: 0.9, calciumMg: 24, potassiumMg: 260, sodiumMg: 185, vitCMg: 25 },
    },
    unitWeights: { katori: 130, bowl: 140 },
    defaultOilTsp: 1.0,
    category: 'vegetable',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Sauteed cauliflower and potato with spices and ~1 tsp oil.',
  },
  {
    id: 'db_bandha',
    keywords: ['bandha', 'cabbage', 'bandha ko tarkari', 'patta gobi'],
    name: 'Spiced Cabbage Tarkari (Bandha)',
    nepaliName: 'बन्दाको तरकारी',
    defaultPortion: '1 bowl (120g)',
    grams: 120,
    per100g: {
      p: 1.7,
      c: 7.2,
      f: 3.2,
      fib: 2.5,
      micros: { ironMg: 0.6, calciumMg: 40, potassiumMg: 195, sodiumMg: 165, vitCMg: 23 },
    },
    unitWeights: { katori: 120, bowl: 130 },
    defaultOilTsp: 0.75,
    category: 'vegetable',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Sauteed cabbage with mustard seeds, turmeric, and ~0.75 tsp oil.',
  },
  {
    id: 'db_gundruk',
    keywords: ['gundruk', 'gundruk jhol', 'gundruk bhatmas', 'fermented leafy greens'],
    name: 'Gundruk Jhol (with Bhatmas)',
    nepaliName: 'गुन्द्रुकको झोल',
    defaultPortion: '1 bowl (150g)',
    grams: 150,
    per100g: {
      p: 3.2,
      c: 5.4,
      f: 2.4,
      fib: 2.7,
      micros: { ironMg: 2.5, calciumMg: 78, potassiumMg: 195, sodiumMg: 190, vitCMg: 8 },
    },
    unitWeights: { katori: 150, bowl: 160 },
    defaultOilTsp: 0.5,
    category: 'vegetable',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Fermented dried greens soup with soybeans and ~0.5 tsp mustard oil.',
  },
  {
    id: 'db_aloo_tama',
    keywords: ['aloo tama', 'tama', 'bodi', 'aloo tama bodi', 'bamboo shoot curry'],
    name: 'Aloo Tama Bodi (Potato, Bamboo Shoot & Black-Eyed Peas)',
    nepaliName: 'आलु तामा बोडी',
    defaultPortion: '1 bowl (160g)',
    grams: 160,
    per100g: {
      p: 4.1,
      c: 16.5,
      f: 2.5,
      fib: 3.4,
      micros: { ironMg: 1.8, calciumMg: 28, potassiumMg: 255, sodiumMg: 210, vitCMg: 6 },
    },
    unitWeights: { katori: 150, bowl: 160 },
    defaultOilTsp: 0.75,
    category: 'vegetable',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Traditional tangy stew with bamboo shoots, potatoes, black-eyed peas, and ~0.75 tsp oil.',
  },
  {
    id: 'db_bhindi',
    keywords: ['bhindi', 'ramtoriya', 'okra', 'lady finger', 'bhindi tarkari'],
    name: 'Stir-Fried Bhindi (Okra Tarkari)',
    nepaliName: 'भिन्डी',
    defaultPortion: '1 small bowl (120g)',
    grams: 120,
    per100g: {
      p: 2.0,
      c: 8.2,
      f: 3.8,
      fib: 3.2,
      micros: { ironMg: 0.8, calciumMg: 78, potassiumMg: 270, sodiumMg: 165, vitCMg: 18 },
    },
    unitWeights: { katori: 120, bowl: 130 },
    defaultOilTsp: 1.0,
    category: 'vegetable',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Pan-sauteed okra with onions and ~1 tsp mustard oil.',
  },
  {
    id: 'db_karela',
    keywords: ['karela', 'bitter gourd', 'tite karela'],
    name: 'Sauteed Karela (Bitter Gourd)',
    nepaliName: 'करेला',
    defaultPortion: '1 small bowl (100g)',
    grams: 100,
    per100g: {
      p: 1.6,
      c: 5.5,
      f: 4.0,
      fib: 2.8,
      micros: { ironMg: 0.7, calciumMg: 24, potassiumMg: 265, sodiumMg: 155, vitCMg: 32 },
    },
    unitWeights: { katori: 100, bowl: 110 },
    defaultOilTsp: 1.0,
    category: 'vegetable',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Thinly sliced bitter gourd sauteed with ~1 tsp oil.',
  },
  {
    id: 'db_iskus_lauka',
    keywords: ['iskus', 'chayote', 'lauka', 'bottle gourd', 'ghiraula', 'squash tarkari'],
    name: 'Iskus / Lauka Tarkari (Gourd Curry)',
    nepaliName: 'इस्कुस / लौका',
    defaultPortion: '1 bowl (140g)',
    grams: 140,
    per100g: {
      p: 1.0,
      c: 5.4,
      f: 2.2,
      fib: 1.8,
      micros: { ironMg: 0.5, calciumMg: 22, potassiumMg: 155, sodiumMg: 145, vitCMg: 9 },
    },
    unitWeights: { katori: 130, bowl: 140 },
    defaultOilTsp: 0.5,
    category: 'vegetable',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Lightly simmered gourd curry with ~0.5 tsp oil.',
  },
  {
    id: 'db_mixed_veg',
    keywords: ['mixed veg', 'mix veg', 'mixed vegetable', 'sabzi', 'seasonal tarkari'],
    name: 'Mixed Seasonal Vegetable Tarkari',
    nepaliName: 'मिक्स तरकारी',
    defaultPortion: '1 bowl (140g)',
    grams: 140,
    per100g: {
      p: 2.4,
      c: 10.5,
      f: 3.4,
      fib: 3.1,
      micros: { ironMg: 1.1, calciumMg: 34, potassiumMg: 240, sodiumMg: 185, vitCMg: 16, vitAIu: 900 },
    },
    unitWeights: { katori: 130, bowl: 140 },
    defaultOilTsp: 1.0,
    category: 'vegetable',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Seasonal beans, peas, carrot, and cauliflower sauteed with ~1 tsp oil.',
  },
  {
    id: 'db_salad',
    keywords: ['salad', 'green salad', 'cucumber salad', 'kakro', 'mula', 'radish salad', 'raw salad'],
    name: 'Fresh Cucumber, Carrot & Radish Salad',
    nepaliName: 'सलाद',
    defaultPortion: '1 bowl (100g)',
    grams: 100,
    per100g: {
      p: 0.8,
      c: 5.8,
      f: 0.2,
      fib: 1.8,
      micros: { ironMg: 0.4, calciumMg: 24, potassiumMg: 210, sodiumMg: 18, vitCMg: 14, vitAIu: 1200 },
    },
    unitWeights: { bowl: 100, plate: 120, katori: 80 },
    defaultOilTsp: 0,
    category: 'vegetable',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Raw sliced cucumber, carrot, and radish without oily dressing.',
  },

  // =========================================================================
  // EGGS, MEAT, FISH & LEAN PROTEINS
  // =========================================================================
  {
    id: 'db_egg_boiled',
    keywords: ['boiled egg', 'boiled eggs', 'hard boiled egg', 'anda', 'egg', 'eggs'],
    name: 'Egg (Boiled)',
    nepaliName: 'उसिनेको अण्डा',
    defaultPortion: '1 large (50g)',
    grams: 50,
    per100g: {
      p: 12.6,
      c: 1.1,
      f: 10.6,
      fib: 0,
      micros: { ironMg: 1.2, calciumMg: 50, potassiumMg: 126, sodiumMg: 124, vitB12Mcg: 1.1, vitDIu: 87 },
    },
    unitWeights: { piece: 50, egg: 50 },
    defaultOilTsp: 0,
    category: 'meat_protein',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Hard-boiled whole egg (yolk + white) without oil.',
  },
  {
    id: 'db_egg_fried',
    keywords: ['fried egg', 'omelette', 'omlet', 'anda fry', 'scrambled egg', 'eggs omelette'],
    name: 'Egg (Fried / Omelette)',
    nepaliName: 'अण्डा फ्राई / अम्लेट',
    defaultPortion: '1 large egg (55g)',
    grams: 55,
    per100g: {
      p: 11.8,
      c: 1.2,
      f: 16.8,
      fib: 0,
      micros: { ironMg: 1.2, calciumMg: 48, potassiumMg: 122, sodiumMg: 180, vitB12Mcg: 1.0, vitDIu: 80 },
    },
    unitWeights: { piece: 55, egg: 55 },
    defaultOilTsp: 0.75,
    category: 'meat_protein',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Pan-cooked egg with ~0.75 tsp cooking oil per egg.',
  },
  {
    id: 'db_chicken_breast',
    keywords: ['boiled chicken', 'chicken breast', 'grilled chicken', 'roasted chicken', 'poached chicken', 'lean chicken'],
    name: 'Boiled / Grilled Chicken Breast (Lean)',
    nepaliName: 'उसिनेको कुखुराको मासु',
    defaultPortion: '1 serving (150g cooked)',
    grams: 150,
    per100g: {
      p: 31.0,
      c: 0,
      f: 3.6,
      fib: 0,
      micros: { ironMg: 1.0, calciumMg: 15, potassiumMg: 256, magnesiumMg: 29, sodiumMg: 74, zincMg: 1.0, vitB12Mcg: 0.3 },
    },
    unitWeights: { piece: 120, breast: 150, bowl: 150 },
    defaultOilTsp: 0,
    category: 'meat_protein',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Skinless chicken breast boiled or grilled without gravy or added oil.',
  },
  {
    id: 'db_chicken_curry',
    keywords: ['chicken curry', 'kukhura ko masu', 'chicken tarkari', 'masu', 'chicken gravy'],
    name: 'Nepali Chicken Curry (with gravy)',
    nepaliName: 'कुखुराको मासु',
    defaultPortion: '1 bowl (160g cooked)',
    grams: 160,
    per100g: {
      p: 16.8,
      c: 3.0,
      f: 8.8,
      fib: 0.6,
      micros: { ironMg: 1.3, calciumMg: 20, potassiumMg: 195, sodiumMg: 265, zincMg: 1.4, vitB12Mcg: 0.4 },
    },
    unitWeights: { katori: 150, bowl: 160, plate: 220, piece: 45 },
    defaultOilTsp: 1.5,
    ingredients: [
      { name: 'Chicken Pieces (edible meat)', grams: 105 },
      { name: 'Onion-Tomato Spiced Gravy', grams: 48 },
      { name: 'Mustard / Vegetable Oil', grams: 7 },
    ],
    category: 'meat_protein',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Home-style chicken curry stewed with onion, tomato, spices, and ~1.5 tsp oil.',
  },
  {
    id: 'db_mutton_curry',
    keywords: ['mutton', 'khasi ko masu', 'goat meat', 'mutton curry', 'goat curry'],
    name: 'Nepali Mutton / Goat Curry (Khasi ko Masu)',
    nepaliName: 'खसीको मासु',
    defaultPortion: '1 bowl (150g cooked)',
    grams: 150,
    per100g: {
      p: 17.6,
      c: 2.5,
      f: 13.8,
      fib: 0.4,
      micros: { ironMg: 2.2, calciumMg: 18, potassiumMg: 225, sodiumMg: 270, zincMg: 3.0, vitB12Mcg: 1.4 },
    },
    unitWeights: { katori: 140, bowl: 150, plate: 200, piece: 40 },
    defaultOilTsp: 1.5,
    category: 'meat_protein',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Slow-simmered goat meat in aromatic spices and ~1.5 tsp oil.',
  },
  {
    id: 'db_buff_choila',
    keywords: ['choila', 'chhoyla', 'buff choila', 'chicken choila', 'buff curry', 'ranga ko masu'],
    name: 'Spiced Buff Choila / Curry',
    nepaliName: 'छोइला',
    defaultPortion: '1 bowl (130g)',
    grams: 130,
    per100g: {
      p: 21.5,
      c: 3.2,
      f: 7.5,
      fib: 0.8,
      micros: { ironMg: 2.8, calciumMg: 16, potassiumMg: 260, sodiumMg: 290, zincMg: 3.5, vitB12Mcg: 1.8 },
    },
    unitWeights: { plate: 150, bowl: 130, katori: 110 },
    defaultOilTsp: 1.0,
    category: 'meat_protein',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Char-grilled spiced buffalo meat marinated with garlic, ginger, and ~1 tsp mustard oil.',
  },
  {
    id: 'db_fish_curry',
    keywords: ['fish curry', 'machha', 'machha ko jhol', 'fish'],
    name: 'Nepali Fish Curry (Machha ko Jhol)',
    nepaliName: 'माछाको झोल',
    defaultPortion: '1 bowl (150g)',
    grams: 150,
    per100g: {
      p: 14.8,
      c: 2.2,
      f: 6.4,
      fib: 0.4,
      micros: { ironMg: 0.9, calciumMg: 48, potassiumMg: 255, sodiumMg: 245, vitDIu: 75, vitB12Mcg: 1.5 },
    },
    unitWeights: { bowl: 150, piece: 75 },
    defaultOilTsp: 1.25,
    category: 'meat_protein',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Pan-seared freshwater fish in mustard-tomato gravy with ~1.25 tsp oil.',
  },
  {
    id: 'db_sukuti',
    keywords: ['sukuti', 'sukuti fry', 'dried meat'],
    name: 'Buff / Goat Sukuti Fry',
    nepaliName: 'सुकुटी',
    defaultPortion: '1 small plate (70g)',
    grams: 70,
    per100g: {
      p: 45.0,
      c: 4.2,
      f: 14.0,
      fib: 0.6,
      micros: { ironMg: 6.4, calciumMg: 28, potassiumMg: 500, sodiumMg: 460, zincMg: 7.4 },
    },
    unitWeights: { plate: 70, bowl: 70, handful: 35 },
    defaultOilTsp: 1.0,
    category: 'meat_protein',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Dried cured meat stir-fried with ginger, garlic, onions, and ~1 tsp oil.',
  },
  {
    id: 'db_tofu',
    keywords: ['tofu', 'bean curd', 'soya paneer'],
    name: 'Firm Tofu (Plain / Pan-Seared)',
    nepaliName: 'टोफु',
    defaultPortion: '1 serving (100g)',
    grams: 100,
    per100g: {
      p: 12.0,
      c: 2.8,
      f: 6.5,
      fib: 1.0,
      micros: { ironMg: 2.0, calciumMg: 280, potassiumMg: 150, magnesiumMg: 45, sodiumMg: 14 },
    },
    unitWeights: { piece: 25, cube: 25, bowl: 120 },
    defaultOilTsp: 0,
    category: 'meat_protein',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Plain firm soy curd without heavy gravy.',
  },

  // =========================================================================
  // DAIRY & PANEER
  // =========================================================================
  {
    id: 'db_paneer_plain',
    keywords: ['plain paneer', 'raw paneer', 'grilled paneer', 'paneer cube', 'paneer piece', 'cottage cheese', 'paneer'],
    name: 'Plain Paneer (Fresh Cottage Cheese)',
    nepaliName: 'पनिर',
    defaultPortion: '1 serving (100g)',
    grams: 100,
    per100g: {
      p: 18.3,
      c: 3.4,
      f: 20.8,
      fib: 0,
      micros: { ironMg: 0.3, calciumMg: 480, potassiumMg: 115, sodiumMg: 22, vitB12Mcg: 0.8 },
    },
    unitWeights: { piece: 25, cube: 25, slice: 30, bowl: 100 },
    defaultOilTsp: 0,
    category: 'dairy',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Fresh unsalted whole-milk paneer without gravy.',
  },
  {
    id: 'db_paneer',
    keywords: ['matar paneer', 'paneer tarkari', 'paneer curry', 'palak paneer', 'shahi paneer'],
    name: 'Matar Paneer Curry',
    nepaliName: 'मटर पनिर',
    defaultPortion: '1 bowl (150g)',
    grams: 150,
    per100g: {
      p: 8.6,
      c: 8.2,
      f: 12.4,
      fib: 1.6,
      micros: { ironMg: 1.0, calciumMg: 190, potassiumMg: 160, sodiumMg: 240 },
    },
    unitWeights: { katori: 140, bowl: 150, cup: 160 },
    defaultOilTsp: 1.5,
    ingredients: [
      { name: 'Fresh Paneer', grams: 60 },
      { name: 'Green Peas & Onion-Tomato Gravy', grams: 83 },
      { name: 'Cooking Oil / Ghee', grams: 7 },
    ],
    category: 'dairy',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Paneer cubes and peas in spiced onion-tomato gravy with ~1.5 tsp oil.',
  },
  {
    id: 'db_milk',
    keywords: ['milk', 'dudh', 'glass of milk', 'cow milk', 'buffalo milk', 'boiled milk', 'whole milk', 'fresh milk', 'plain milk', 'warm milk'],
    name: 'Fresh Boiled Milk (Dudh)',
    nepaliName: 'दूध',
    defaultPortion: '1 glass (200ml)',
    grams: 200,
    per100g: {
      p: 3.4,
      c: 4.9,
      f: 3.6,
      fib: 0,
      micros: { ironMg: 0.1, calciumMg: 120, potassiumMg: 145, magnesiumMg: 11, sodiumMg: 44, vitB12Mcg: 0.45 },
    },
    unitWeights: { glass: 200, cup: 180, bowl: 200, ml: 1 },
    defaultOilTsp: 0,
    category: 'dairy',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Unsweetened boiled whole milk.',
  },
  {
    id: 'db_dahi',
    keywords: ['dahi', 'curd', 'yogurt', 'plain yogurt', 'juju dhau'],
    name: 'Plain Dahi / Curd (Yogurt)',
    nepaliName: 'दही',
    defaultPortion: '1 small katori (120g)',
    grams: 120,
    per100g: {
      p: 3.8,
      c: 4.8,
      f: 4.2,
      fib: 0,
      micros: { ironMg: 0.1, calciumMg: 145, potassiumMg: 155, sodiumMg: 46, vitB12Mcg: 0.5 },
    },
    unitWeights: { katori: 120, bowl: 150, cup: 150, spoon: 20, tbsp: 15 },
    defaultOilTsp: 0,
    category: 'dairy',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Plain unsweetened whole-milk fermented curd.',
  },
  {
    id: 'db_mohi',
    keywords: ['mohi', 'buttermilk', 'chaas', 'chhach'],
    name: 'Mohi / Plain Buttermilk',
    nepaliName: 'मोही',
    defaultPortion: '1 glass (200ml)',
    grams: 200,
    per100g: {
      p: 1.5,
      c: 2.1,
      f: 1.0,
      fib: 0,
      micros: { calciumMg: 58, potassiumMg: 68, sodiumMg: 38 },
    },
    unitWeights: { glass: 200, cup: 180, ml: 1 },
    defaultOilTsp: 0,
    category: 'dairy',
    referenceSource: 'ICMR_IFCT_2017',
    preparationAssumption: 'Churned curd diluted with water, unsweetened.',
  },
  {
    id: 'db_lassi',
    keywords: ['lassi', 'sweet lassi'],
    name: 'Sweet Lassi',
    nepaliName: 'लस्सी',
    defaultPortion: '1 glass (250ml)',
    grams: 250,
    per100g: {
      p: 2.8,
      c: 13.5,
      f: 3.2,
      fib: 0,
      micros: { calciumMg: 105, potassiumMg: 120, sodiumMg: 36 },
    },
    unitWeights: { glass: 250, cup: 200, ml: 1 },
    defaultSugarTsp: 3,
    category: 'beverage',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Blended yogurt drink with ~3 tsp added sugar.',
  },

  // =========================================================================
  // MOMO & NEPALI SNACKS
  // =========================================================================
  {
    id: 'db_momo_chicken',
    keywords: ['chicken momo', 'chicken momos', 'steamed chicken momo', 'steamed momo', 'momo', 'mo:mo', 'momos'],
    name: 'Steamed Chicken Momo (with Achar)',
    nepaliName: 'चिकेन म:म',
    defaultPortion: '1 plate (10 pieces / 220g)',
    grams: 220,
    per100g: {
      p: 10.0,
      c: 20.5,
      f: 5.6,
      fib: 1.2,
      micros: { ironMg: 1.1, calciumMg: 26, potassiumMg: 135, sodiumMg: 310 },
    },
    unitWeights: { piece: 22, momo: 22, half_plate: 110, plate: 220, bowl: 220 },
    defaultOilTsp: 0.75,
    ingredients: [
      { name: 'Wheat Dumpling Wrapper', grams: 85 },
      { name: 'Seasoned Minced Chicken Filling', grams: 110 },
      { name: 'Tomato Sesame Achar', grams: 25 },
    ],
    category: 'snack',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: '10 steamed chicken dumplings (~22g each) with tomato-sesame achar.',
  },
  {
    id: 'db_momo_buff',
    keywords: ['buff momo', 'buff momos', 'steamed buff momo', 'buffalo momo'],
    name: 'Steamed Buff Momo (with Achar)',
    nepaliName: 'बफ म:म',
    defaultPortion: '1 plate (10 pieces / 220g)',
    grams: 220,
    per100g: {
      p: 10.6,
      c: 20.0,
      f: 6.4,
      fib: 1.2,
      micros: { ironMg: 1.6, calciumMg: 24, potassiumMg: 145, sodiumMg: 325, zincMg: 1.8 },
    },
    unitWeights: { piece: 22, momo: 22, half_plate: 110, plate: 220, bowl: 220 },
    defaultOilTsp: 1.0,
    category: 'snack',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: '10 steamed buff dumplings (~22g each) with tomato-sesame achar.',
  },
  {
    id: 'db_momo_veg',
    keywords: ['veg momo', 'vegetable momo', 'veg momos', 'steamed veg momo'],
    name: 'Steamed Veg Momo (with Achar)',
    nepaliName: 'भेज म:म',
    defaultPortion: '1 plate (10 pieces / 220g)',
    grams: 220,
    per100g: {
      p: 4.0,
      c: 22.8,
      f: 3.9,
      fib: 2.2,
      micros: { ironMg: 1.0, calciumMg: 34, potassiumMg: 140, sodiumMg: 270, vitCMg: 7 },
    },
    unitWeights: { piece: 22, momo: 22, half_plate: 110, plate: 220, bowl: 220 },
    defaultOilTsp: 0.75,
    category: 'snack',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: '10 steamed cabbage-carrot-onion dumplings (~22g each) with achar.',
  },
  {
    id: 'db_sel_roti',
    keywords: ['sel roti', 'selroti', 'sel'],
    name: 'Traditional Sel Roti',
    nepaliName: 'सेल रोटी',
    defaultPortion: '1 ring (60g)',
    grams: 60,
    per100g: {
      p: 4.6,
      c: 62.5,
      f: 14.2,
      fib: 1.6,
      micros: { ironMg: 1.2, calciumMg: 18, potassiumMg: 80, sodiumMg: 45 },
    },
    unitWeights: { ring: 60, piece: 60 },
    defaultOilTsp: 1.8,
    category: 'snack',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Deep-fried sweetened rice flour ring.',
  },
  {
    id: 'db_samosa',
    keywords: ['samosa', 'singada', 'samosas'],
    name: 'Samosa (Potato & Pea Filling)',
    nepaliName: 'समोसा',
    defaultPortion: '1 piece (80g)',
    grams: 80,
    per100g: {
      p: 4.8,
      c: 33.5,
      f: 14.4,
      fib: 2.6,
      micros: { ironMg: 1.4, calciumMg: 22, potassiumMg: 185, sodiumMg: 350 },
    },
    unitWeights: { piece: 80, samosa: 80 },
    defaultOilTsp: 2.5,
    category: 'snack',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Deep-fried refined-flour pastry stuffed with spiced potatoes and peas.',
  },
  {
    id: 'db_chatpate',
    keywords: ['chatpate', 'chatpata', 'nepali chatpate'],
    name: 'Nepali Street-Style Chatpate',
    nepaliName: 'चटपटे',
    defaultPortion: '1 plate / cone (120g)',
    grams: 120,
    per100g: {
      p: 5.4,
      c: 32.5,
      f: 4.6,
      fib: 3.0,
      micros: { ironMg: 2.3, calciumMg: 28, potassiumMg: 175, sodiumMg: 515, vitCMg: 15 },
    },
    unitWeights: { plate: 120, bowl: 120, cone: 100 },
    defaultOilTsp: 1.0,
    category: 'snack',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Puffed rice, crushed noodles, boiled potato, chickpeas, onion, lemon, and mustard oil.',
  },
  {
    id: 'db_panipuri',
    keywords: ['panipuri', 'pani puri', 'golgappa'],
    name: 'Pani Puri (with Spiced Tamarind Water)',
    nepaliName: 'पानीपुरी',
    defaultPortion: '1 plate (8 puris / 180g)',
    grams: 180,
    per100g: {
      p: 2.0,
      c: 19.2,
      f: 2.8,
      fib: 1.2,
      micros: { ironMg: 0.8, calciumMg: 18, potassiumMg: 95, sodiumMg: 325 },
    },
    unitWeights: { plate: 180, piece: 22, puri: 22 },
    defaultOilTsp: 1.0,
    category: 'snack',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: '8 hollow fried puris filled with spiced potato-chickpea mix and tangy water.',
  },
  {
    id: 'db_pakoda',
    keywords: ['pakoda', 'pakora', 'aloo chop', 'vegetable pakoda'],
    name: 'Vegetable Pakoda / Aloo Chop',
    nepaliName: 'पकौडा / आलु चप',
    defaultPortion: '1 serving (80g / 3 pcs)',
    grams: 80,
    per100g: {
      p: 6.0,
      c: 26.8,
      f: 15.0,
      fib: 3.5,
      micros: { ironMg: 1.8, calciumMg: 32, potassiumMg: 230, sodiumMg: 385 },
    },
    unitWeights: { piece: 28, plate: 100, serving: 80 },
    defaultOilTsp: 2.5,
    category: 'snack',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Besan-battered vegetables deep-fried in oil.',
  },
  {
    id: 'db_bara',
    keywords: ['bara', 'wo', 'nepali bara', 'lentil pancake'],
    name: 'Traditional Bara / Wo (Lentil Pancake)',
    nepaliName: 'बारा / व:',
    defaultPortion: '1 piece (65g)',
    grams: 65,
    per100g: {
      p: 11.0,
      c: 30.8,
      f: 6.5,
      fib: 5.4,
      micros: { ironMg: 3.4, calciumMg: 48, potassiumMg: 310, sodiumMg: 195, folateMcg: 120 },
    },
    unitWeights: { piece: 65 },
    defaultOilTsp: 0.75,
    category: 'snack',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Ground black lentil patty pan-toasted with ~0.75 tsp oil.',
  },
  {
    id: 'db_biscuit',
    keywords: ['digestive biscuit', 'biscuit', 'biscuits', 'marie biscuit', 'cookie', 'cookies'],
    name: 'Digestive / Marie Biscuit',
    nepaliName: 'बिस्कुट',
    defaultPortion: '1 biscuit (15g)',
    grams: 15,
    per100g: {
      p: 7.0,
      c: 66.0,
      f: 20.5,
      fib: 3.5,
      micros: { ironMg: 2.0, calciumMg: 45, potassiumMg: 140, sodiumMg: 380 },
    },
    unitWeights: { piece: 15, biscuit: 15, pack: 75 },
    defaultOilTsp: 0,
    category: 'snack',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Standard wholemeal digestive biscuit (~71 kcal per biscuit).',
  },
  {
    id: 'db_peanuts',
    keywords: ['peanuts', 'badam', 'roasted peanuts', 'groundnuts'],
    name: 'Roasted Peanuts (Badam)',
    nepaliName: 'बदाम',
    defaultPortion: '1 handful (30g)',
    grams: 30,
    per100g: {
      p: 25.8,
      c: 16.1,
      f: 49.2,
      fib: 8.5,
      micros: { ironMg: 4.6, calciumMg: 92, potassiumMg: 705, magnesiumMg: 168, sodiumMg: 18, zincMg: 3.3 },
    },
    unitWeights: { handful: 30, katori: 50, spoon: 10, tbsp: 10 },
    defaultOilTsp: 0,
    category: 'snack',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Dry-roasted peanuts without added oil or salt.',
  },
  {
    id: 'db_almonds',
    keywords: ['almonds', 'almond', 'kagazi badam', 'soaked almonds'],
    name: 'Almonds (Raw / Soaked)',
    nepaliName: 'कागजी बदाम',
    defaultPortion: '10 almonds (12g)',
    grams: 12,
    per100g: {
      p: 21.2,
      c: 21.6,
      f: 49.9,
      fib: 12.5,
      micros: { ironMg: 3.7, calciumMg: 269, potassiumMg: 733, magnesiumMg: 270, sodiumMg: 1, zincMg: 3.1 },
    },
    unitWeights: { piece: 1.2, handful: 28, spoon: 10, tbsp: 10 },
    defaultOilTsp: 0,
    category: 'snack',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Whole raw or soaked almonds.',
  },

  // =========================================================================
  // FRUITS
  // =========================================================================
  {
    id: 'db_banana',
    keywords: ['banana', 'kera', 'bananas'],
    name: 'Banana (Ripe)',
    nepaliName: 'केरा',
    defaultPortion: '1 medium (118g peeled)',
    grams: 118,
    per100g: {
      p: 1.1,
      c: 22.8,
      f: 0.3,
      fib: 2.6,
      micros: { ironMg: 0.3, calciumMg: 5, potassiumMg: 358, magnesiumMg: 27, sodiumMg: 1, vitCMg: 8.7 },
    },
    unitWeights: { piece: 118, fruit: 118, banana: 118 },
    defaultOilTsp: 0,
    category: 'staple',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Raw peeled medium banana.',
  },
  {
    id: 'db_apple',
    keywords: ['apple', 'syau', 'apples'],
    name: 'Apple (Fresh)',
    nepaliName: 'स्याउ',
    defaultPortion: '1 medium (150g)',
    grams: 150,
    per100g: {
      p: 0.3,
      c: 13.8,
      f: 0.2,
      fib: 2.4,
      micros: { ironMg: 0.1, calciumMg: 6, potassiumMg: 107, sodiumMg: 1, vitCMg: 4.6 },
    },
    unitWeights: { piece: 150, fruit: 150, apple: 150 },
    defaultOilTsp: 0,
    category: 'staple',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Fresh unpeeled medium apple.',
  },
  {
    id: 'db_mango',
    keywords: ['mango', 'aanp', 'aamp', 'mangoes'],
    name: 'Fresh Ripe Mango (Aanp)',
    nepaliName: 'आँप',
    defaultPortion: '1 medium (165g edible)',
    grams: 165,
    per100g: {
      p: 0.8,
      c: 15.0,
      f: 0.4,
      fib: 1.6,
      micros: { ironMg: 0.2, calciumMg: 11, potassiumMg: 168, sodiumMg: 1, vitCMg: 36, vitAIu: 1082 },
    },
    unitWeights: { piece: 165, cup: 165, bowl: 165 },
    defaultOilTsp: 0,
    category: 'staple',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Fresh ripe peeled mango.',
  },
  {
    id: 'db_orange',
    keywords: ['orange', 'suntala', 'mandarin', 'tangerine', 'oranges'],
    name: 'Fresh Orange / Suntala',
    nepaliName: 'सुन्तला',
    defaultPortion: '1 medium (130g peeled)',
    grams: 130,
    per100g: {
      p: 0.9,
      c: 11.8,
      f: 0.1,
      fib: 2.4,
      micros: { ironMg: 0.1, calciumMg: 40, potassiumMg: 181, sodiumMg: 0, vitCMg: 53 },
    },
    unitWeights: { piece: 130, fruit: 130 },
    defaultOilTsp: 0,
    category: 'staple',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Fresh peeled Nepali mandarin / orange.',
  },
  {
    id: 'db_papaya',
    keywords: ['papaya', 'mewa', 'pawpaw'],
    name: 'Fresh Ripe Papaya (Mewa)',
    nepaliName: 'मेवा',
    defaultPortion: '1 bowl (150g cubed)',
    grams: 150,
    per100g: {
      p: 0.5,
      c: 10.8,
      f: 0.3,
      fib: 1.7,
      micros: { ironMg: 0.3, calciumMg: 20, potassiumMg: 182, sodiumMg: 8, vitCMg: 61, vitAIu: 950 },
    },
    unitWeights: { bowl: 150, cup: 145, slice: 100 },
    defaultOilTsp: 0,
    category: 'staple',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Fresh ripe cubed papaya.',
  },

  // =========================================================================
  // CONDIMENTS, ACHAR, OILS & GHEE
  // =========================================================================
  {
    id: 'db_achar_tomato',
    keywords: ['golbheda ko achar', 'tomato achar', 'tomato chutney', 'achar', 'chutney'],
    name: 'Tomato & Sesame Achar (Golbheda ko Achar)',
    nepaliName: 'गोलभेँडाको अचार',
    defaultPortion: '2 tablespoons (40g)',
    grams: 40,
    per100g: {
      p: 3.0,
      c: 10.2,
      f: 6.8,
      fib: 3.0,
      micros: { ironMg: 1.4, calciumMg: 115, potassiumMg: 275, sodiumMg: 340, vitCMg: 28 },
    },
    unitWeights: { tbsp: 20, tsp: 7, spoon: 15, katori: 60 },
    defaultOilTsp: 0.25,
    category: 'fat_condiment',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Charred tomatoes ground with roasted sesame seeds, timur, and chili.',
  },
  {
    id: 'db_aloo_achar',
    keywords: ['aloo achar', 'alu achar', 'aloo ko achar', 'potato pickle'],
    name: 'Nepali Aloo ko Achar (Spiced Potato Salad)',
    nepaliName: 'आलुको अचार',
    defaultPortion: '1 small katori (100g)',
    grams: 100,
    per100g: {
      p: 2.6,
      c: 16.5,
      f: 6.5,
      fib: 2.5,
      micros: { ironMg: 1.2, calciumMg: 68, potassiumMg: 310, sodiumMg: 265, vitCMg: 15 },
    },
    unitWeights: { katori: 100, bowl: 120, spoon: 20, tbsp: 20 },
    defaultOilTsp: 1.0,
    category: 'fat_condiment',
    referenceSource: 'NEPAL_DFTQC',
    preparationAssumption: 'Boiled potato & cucumber tossed with roasted sesame, lemon, and ~1 tsp mustard oil tempering.',
  },
  {
    id: 'db_ghee',
    keywords: ['ghee', 'ghiu', 'clarified butter', 'desi ghee'],
    name: 'Pure Desi Ghee (Ghiu)',
    nepaliName: 'घ्यू',
    defaultPortion: '1 teaspoon (4.5g)',
    grams: 4.5,
    per100g: {
      p: 0,
      c: 0,
      f: 100.0,
      fib: 0,
      micros: { vitAIu: 3069 },
    },
    unitWeights: { tsp: 4.5, teaspoon: 4.5, spoon: 4.5, tbsp: 13.5, tablespoon: 13.5 },
    defaultOilTsp: 1,
    category: 'fat_condiment',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Pure clarified butterfat (~40.5 kcal per 4.5g tsp; ~122 kcal per 13.5g tbsp).',
  },
  {
    id: 'db_oil',
    keywords: ['mustard oil', 'tori ko tel', 'cooking oil', 'vegetable oil', 'sunflower oil', 'olive oil', 'oil'],
    name: 'Mustard / Cooking Oil (Tel)',
    nepaliName: 'तोरीको तेल',
    defaultPortion: '1 teaspoon (4.5g)',
    grams: 4.5,
    per100g: {
      p: 0,
      c: 0,
      f: 100.0,
      fib: 0,
      micros: { sodiumMg: 0 },
    },
    unitWeights: { tsp: 4.5, teaspoon: 4.5, spoon: 4.5, tbsp: 13.5, tablespoon: 13.5 },
    defaultOilTsp: 1,
    category: 'fat_condiment',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Pure culinary oil (~40.5 kcal per 4.5g tsp; ~122 kcal per 13.5g tbsp).',
  },

  // =========================================================================
  // BEVERAGES
  // =========================================================================
  {
    id: 'db_chiya_milk',
    keywords: ['milk tea', 'chiya', 'chai', 'tea with milk', 'dudh chiya', 'nepali tea', 'masala tea'],
    name: 'Milk Tea / Chiya (with 1 tsp sugar)',
    nepaliName: 'दूध चिया',
    defaultPortion: '1 cup (150ml)',
    grams: 150,
    per100g: {
      p: 1.7,
      c: 6.2,
      f: 2.0,
      fib: 0,
      micros: { calciumMg: 58, potassiumMg: 68, sodiumMg: 22 },
    },
    unitWeights: { cup: 150, glass: 180, ml: 1 },
    defaultSugarTsp: 1,
    ingredients: [
      { name: 'Whole Milk', grams: 75 },
      { name: 'Brewed Tea Water', grams: 71 },
      { name: 'Refined Sugar (1 tsp)', grams: 4 },
    ],
    category: 'beverage',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Equal parts milk and water with 1 tsp sugar (4g carbs / 16 kcal).',
  },
  {
    id: 'db_chiya_black',
    keywords: ['black tea', 'kalo chiya', 'lemon tea', 'red tea', 'sugar free tea', 'green tea'],
    name: 'Black Tea / Kalo Chiya (Sugar-Free)',
    nepaliName: 'कालो चिया',
    defaultPortion: '1 cup (150ml)',
    grams: 150,
    per100g: {
      p: 0.1,
      c: 0.3,
      f: 0,
      fib: 0,
      micros: { potassiumMg: 24, sodiumMg: 2 },
    },
    unitWeights: { cup: 150, glass: 180, ml: 1 },
    defaultSugarTsp: 0,
    category: 'beverage',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Brewed tea without milk or added sugar.',
  },
  {
    id: 'db_coffee_black',
    keywords: ['black coffee', 'americano', 'espresso', 'kalo coffee'],
    name: 'Black Coffee (Sugar-Free)',
    nepaliName: 'कालो कफी',
    defaultPortion: '1 cup (200ml)',
    grams: 200,
    per100g: {
      p: 0.1,
      c: 0.1,
      f: 0,
      fib: 0,
      micros: { potassiumMg: 49, magnesiumMg: 3, sodiumMg: 2 },
    },
    unitWeights: { cup: 200, mug: 240, ml: 1 },
    defaultSugarTsp: 0,
    category: 'beverage',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Brewed black coffee without milk or sugar.',
  },
  {
    id: 'db_coffee_milk',
    keywords: ['milk coffee', 'coffee with milk', 'latte', 'cappuccino', 'coffee'],
    name: 'Milk Coffee (with 1 tsp sugar)',
    nepaliName: 'दूध कफी',
    defaultPortion: '1 cup (200ml)',
    grams: 200,
    per100g: {
      p: 2.2,
      c: 5.2,
      f: 2.3,
      fib: 0,
      micros: { calciumMg: 78, potassiumMg: 105, sodiumMg: 28 },
    },
    unitWeights: { cup: 200, mug: 240, glass: 200, ml: 1 },
    defaultSugarTsp: 1,
    category: 'beverage',
    referenceSource: 'COMPOSITE_RECIPE',
    preparationAssumption: 'Coffee prepared with ~130ml whole milk and 1 tsp sugar.',
  },
  {
    id: 'db_soft_drink',
    keywords: ['coke', 'coca cola', 'cola', 'pepsi', 'sprite', 'fanta', 'soft drink', 'cold drink', 'soda'],
    name: 'Sweetened Soft Drink / Cola',
    nepaliName: 'चिसो पेय',
    defaultPortion: '1 glass / can (250ml)',
    grams: 250,
    per100g: {
      p: 0,
      c: 10.6,
      f: 0,
      fib: 0,
      micros: { sodiumMg: 4, potassiumMg: 2 },
    },
    unitWeights: { glass: 250, can: 330, bottle: 500, cup: 240, ml: 1 },
    defaultSugarTsp: 6.5,
    category: 'beverage',
    referenceSource: 'USDA_FDC',
    preparationAssumption: 'Standard sugar-sweetened carbonated beverage (~10.6g sugar per 100ml, zero protein/fat).',
  },
];

export const VERIFIED_FOOD_DATABASE: FoodCompositionEntry[] = RAW_FOOD_SPECS.map(compileEntry);
