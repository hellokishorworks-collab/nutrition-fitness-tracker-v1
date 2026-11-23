import { FoodItem, Micronutrients, UserProfile, UserTargets, NutritionSource, ConfidenceLevel } from '../types';

/**
 * Clean rounding for display without misleading decimal precision.
 * Calories, Steps, Water: whole numbers.
 * Macros: 1 decimal place or whole if integer.
 */
export function formatKcal(val?: number): string {
  if (val === undefined || val === null || isNaN(val)) return '—';
  return Math.round(val).toLocaleString();
}

export function formatGrams(val?: number): string {
  if (val === undefined || val === null || isNaN(val)) return '—';
  const rounded = Math.round(val * 10) / 10;
  return rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1);
}

/**
 * Calculates sum of food items inside a meal with rigorous micronutrient aggregation
 */
export function calculateMealTotals(items: FoodItem[]): {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  micronutrients: Micronutrients;
} {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let fiber = 0;

  const micronutrients: Micronutrients = {
    ironMg: 0,
    calciumMg: 0,
    potassiumMg: 0,
    magnesiumMg: 0,
    sodiumMg: 0,
    zincMg: 0,
    vitAIu: 0,
    vitCMg: 0,
    vitDIu: 0,
    vitB12Mcg: 0,
    folateMcg: 0,
  };

  for (const item of items) {
    calories += item.calories || 0;
    protein += item.protein || 0;
    carbs += item.carbs || 0;
    fat += item.fat || 0;
    fiber += item.fiber || 0;

    if (item.micronutrients) {
      if (item.micronutrients.ironMg) micronutrients.ironMg = (micronutrients.ironMg || 0) + item.micronutrients.ironMg;
      if (item.micronutrients.calciumMg) micronutrients.calciumMg = (micronutrients.calciumMg || 0) + item.micronutrients.calciumMg;
      if (item.micronutrients.potassiumMg) micronutrients.potassiumMg = (micronutrients.potassiumMg || 0) + item.micronutrients.potassiumMg;
      if (item.micronutrients.magnesiumMg) micronutrients.magnesiumMg = (micronutrients.magnesiumMg || 0) + item.micronutrients.magnesiumMg;
      if (item.micronutrients.sodiumMg) micronutrients.sodiumMg = (micronutrients.sodiumMg || 0) + item.micronutrients.sodiumMg;
      if (item.micronutrients.zincMg) micronutrients.zincMg = (micronutrients.zincMg || 0) + item.micronutrients.zincMg;
      if (item.micronutrients.vitAIu) micronutrients.vitAIu = (micronutrients.vitAIu || 0) + item.micronutrients.vitAIu;
      if (item.micronutrients.vitCMg) micronutrients.vitCMg = (micronutrients.vitCMg || 0) + item.micronutrients.vitCMg;
      if (item.micronutrients.vitDIu) micronutrients.vitDIu = (micronutrients.vitDIu || 0) + item.micronutrients.vitDIu;
      if (item.micronutrients.vitB12Mcg) micronutrients.vitB12Mcg = (micronutrients.vitB12Mcg || 0) + item.micronutrients.vitB12Mcg;
      if (item.micronutrients.folateMcg) micronutrients.folateMcg = (micronutrients.folateMcg || 0) + item.micronutrients.folateMcg;
    }
  }

  const roundedMicronutrients: Micronutrients = {
    ironMg: Math.round((micronutrients.ironMg || 0) * 10) / 10,
    calciumMg: Math.round(micronutrients.calciumMg || 0),
    potassiumMg: Math.round(micronutrients.potassiumMg || 0),
    magnesiumMg: Math.round(micronutrients.magnesiumMg || 0),
    sodiumMg: Math.round(micronutrients.sodiumMg || 0),
    zincMg: Math.round((micronutrients.zincMg || 0) * 10) / 10,
    vitAIu: Math.round(micronutrients.vitAIu || 0),
    vitCMg: Math.round(micronutrients.vitCMg || 0),
    vitDIu: Math.round(micronutrients.vitDIu || 0),
    vitB12Mcg: Math.round((micronutrients.vitB12Mcg || 0) * 10) / 10,
    folateMcg: Math.round(micronutrients.folateMcg || 0),
  };

  return {
    calories: Math.round(calories),
    protein: Math.round(protein * 10) / 10,
    carbs: Math.round(carbs * 10) / 10,
    fat: Math.round(fat * 10) / 10,
    fiber: Math.round(fiber * 10) / 10,
    micronutrients: roundedMicronutrients,
  };
}

/**
 * Verified Food Composition Catalog
 * Sourced from ICMR-NIN (Indian Council of Medical Research / National Institute of Nutrition)
 * and USDA FoodData Central South Asian food composition references.
 */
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
  category: 'staple' | 'dal_lentils' | 'vegetable' | 'meat_protein' | 'dairy' | 'beverage' | 'snack' | 'fat_condiment';
  preparationAssumption?: string;
}

export const COMMON_FOOD_DATABASE: FoodCompositionEntry[] = [
  // 1. Traditional Dal Bhat Tarkari Plate
  {
    id: 'db_dal_bhat',
    keywords: ['dal bhat', 'daal bhaat', 'dal bhat tarkari', 'dal-bhat', 'nepali thali', 'bhat tarkari', 'thali'],
    name: 'Dal Bhat Tarkari (Standard Plate)',
    nepaliName: 'दाल भात तरकारी',
    defaultPortion: '1 full traditional thali (rice, dal, aloo saag tarkari, achar)',
    grams: 480,
    kcal: 580,
    p: 16.2,
    c: 98.0,
    f: 12.0,
    fib: 8.5,
    micros: { ironMg: 3.8, calciumMg: 75, potassiumMg: 520, vitCMg: 18, sodiumMg: 560 },
    category: 'staple',
    preparationAssumption: 'Includes 1.5 katori cooked rice, 1 katori yellow dal, seasonal aloo tarkari, and 1.5 tsp cooking oil across the meal.',
  },
  // 2. Steamed Cooked Rice
  {
    id: 'db_rice',
    keywords: ['rice', 'bhat', 'bhaat', 'steamed rice', 'cooked rice', 'chamal', 'white rice'],
    name: 'Cooked White Rice (Bhat)',
    nepaliName: 'भात',
    defaultPortion: '1 medium katori / bowl (150g cooked)',
    grams: 150,
    kcal: 195,
    p: 4.1,
    c: 43.0,
    f: 0.5,
    fib: 0.6,
    micros: { ironMg: 1.2, potassiumMg: 55, sodiumMg: 2 },
    category: 'staple',
    preparationAssumption: 'Steamed in water without added salt or oil.',
  },
  // 3. Cooked Brown Rice
  {
    id: 'db_brown_rice',
    keywords: ['brown rice', 'brown bhat'],
    name: 'Cooked Brown Rice',
    nepaliName: 'ब्राउन राइस',
    defaultPortion: '1 medium katori (150g cooked)',
    grams: 150,
    kcal: 182,
    p: 4.5,
    c: 38.5,
    f: 1.5,
    fib: 2.8,
    micros: { ironMg: 1.5, magnesiumMg: 64, potassiumMg: 120 },
    category: 'staple',
    preparationAssumption: 'Boiled whole grain brown rice.',
  },
  // 4. Beaten Rice (Chiura)
  {
    id: 'db_chiura',
    keywords: ['chiura', 'beaten rice', 'poha', 'baji', 'flattened rice'],
    name: 'Beaten Rice (Chiura / Baji)',
    nepaliName: 'चिउरा',
    defaultPortion: '1 katori / bowl (60g dry)',
    grams: 60,
    kcal: 215,
    p: 4.0,
    c: 46.5,
    f: 0.7,
    fib: 1.8,
    micros: { ironMg: 3.2, potassiumMg: 80 },
    category: 'staple',
    preparationAssumption: 'Raw/crisp beaten rice without frying.',
  },
  // 5. Dhindo (Buckwheat / Millet porridge)
  {
    id: 'db_dhindo',
    keywords: ['dhindo', 'dindo', 'millet dhindo', 'buckwheat dhindo', 'kodo ko dhindo', 'phapar ko dhindo'],
    name: 'Traditional Dhindo (Millet / Buckwheat)',
    nepaliName: 'ढिँडो',
    defaultPortion: '1 serving (200g cooked)',
    grams: 200,
    kcal: 230,
    p: 6.2,
    c: 48.0,
    f: 1.6,
    fib: 5.4,
    micros: { ironMg: 3.5, magnesiumMg: 75, potassiumMg: 280 },
    category: 'staple',
    preparationAssumption: 'Cooked in boiling water by continuous vigorous stirring, traditionally eaten with gundruk or meat soup.',
  },
  // 6. Yellow Lentil Soup (Musuro Dal)
  {
    id: 'db_dal_yellow',
    keywords: ['dal', 'daal', 'yellow dal', 'musuro', 'lentil soup', 'musuro dal'],
    name: 'Cooked Lentil Soup (Yellow Musuro Dal)',
    nepaliName: 'मुसुरोको दाल',
    defaultPortion: '1 katori / bowl (160ml)',
    grams: 160,
    kcal: 145,
    p: 8.8,
    c: 21.0,
    f: 2.6,
    fib: 4.4,
    micros: { ironMg: 2.4, potassiumMg: 310, folateMcg: 120, sodiumMg: 240 },
    category: 'dal_lentils',
    preparationAssumption: 'Tempered with cumin, garlic, and 0.5 tsp mustard oil.',
  },
  // 7. Black Lentil Soup (Kalo Maas ko Dal)
  {
    id: 'db_dal_black',
    keywords: ['kalo dal', 'black dal', 'maas ko dal', 'urad dal', 'maas dal'],
    name: 'Black Lentil Soup (Kalo Maas Dal)',
    nepaliName: 'कालो मासको दाल',
    defaultPortion: '1 katori / bowl (160ml)',
    grams: 160,
    kcal: 165,
    p: 10.2,
    c: 24.0,
    f: 2.8,
    fib: 5.8,
    micros: { ironMg: 3.1, calciumMg: 60, potassiumMg: 340, folateMcg: 140 },
    category: 'dal_lentils',
    preparationAssumption: 'Slow-cooked black lentils tempered with jimbu and 0.5 tsp ghee/oil.',
  },
  // 8. Rahar Dal (Pigeon Pea)
  {
    id: 'db_dal_rahar',
    keywords: ['rahar dal', 'toor dal', 'arhar dal', 'rahar'],
    name: 'Rahar Dal (Pigeon Pea Soup)',
    nepaliName: 'रहरको दाल',
    defaultPortion: '1 katori / bowl (160ml)',
    grams: 160,
    kcal: 150,
    p: 9.2,
    c: 22.5,
    f: 2.2,
    fib: 4.6,
    micros: { ironMg: 2.2, potassiumMg: 320, folateMcg: 135 },
    category: 'dal_lentils',
    preparationAssumption: 'Tempered with mustard seed and turmeric with 0.5 tsp oil.',
  },
  // 9. Kwati (Mixed Sprouted Nine-Beans Soup)
  {
    id: 'db_kwati',
    keywords: ['kwati', 'quati', 'mixed bean soup', 'sprouted beans'],
    name: 'Kwati (Sprouted Mixed Nine-Bean Soup)',
    nepaliName: 'क्वाँटी',
    defaultPortion: '1 bowl (180g cooked)',
    grams: 180,
    kcal: 195,
    p: 12.5,
    c: 31.0,
    f: 3.2,
    fib: 7.8,
    micros: { ironMg: 3.9, calciumMg: 85, potassiumMg: 460, folateMcg: 150 },
    category: 'dal_lentils',
    preparationAssumption: 'Sprouted legumes boiled and tempered with ajwain (jwano) and garlic with 0.5 tsp mustard oil.',
  },
  // 10. Whole Wheat Roti / Chapati
  {
    id: 'db_roti',
    keywords: ['roti', 'chapati', 'phulka', 'flatbread', 'rotis'],
    name: 'Whole Wheat Roti / Chapati',
    nepaliName: 'रोटी',
    defaultPortion: '1 piece (40g)',
    grams: 40,
    kcal: 110,
    p: 3.4,
    c: 22.0,
    f: 1.1,
    fib: 3.0,
    micros: { ironMg: 1.2, magnesiumMg: 32, sodiumMg: 2 },
    category: 'staple',
    preparationAssumption: 'Tawa-toasted 100% whole wheat flour without applied butter/ghee.',
  },
  // 11. Whole Wheat Paratha
  {
    id: 'db_paratha',
    keywords: ['paratha', 'plain paratha', 'oil roti', 'parathas'],
    name: 'Plain Paratha (Pan-fried)',
    nepaliName: 'पराठा',
    defaultPortion: '1 piece (65g)',
    grams: 65,
    kcal: 220,
    p: 4.5,
    c: 28.0,
    f: 10.0,
    fib: 3.2,
    micros: { ironMg: 1.5, sodiumMg: 110 },
    category: 'staple',
    preparationAssumption: 'Pan-fried with approximately 1.5 tsp oil or ghee.',
  },
  // 12. Aloo Tarkari
  {
    id: 'db_aloo_tarkari',
    keywords: ['aloo tarkari', 'potato curry', 'aloo curry', 'tarkari', 'aloo'],
    name: 'Spiced Potato Tarkari (Aloo Tarkari)',
    nepaliName: 'आलु तरकारी',
    defaultPortion: '1 small bowl (130g)',
    grams: 130,
    kcal: 135,
    p: 2.8,
    c: 22.0,
    f: 4.2,
    fib: 3.2,
    micros: { vitCMg: 14, potassiumMg: 380, ironMg: 1.1 },
    category: 'vegetable',
    preparationAssumption: 'Simmered potatoes with cumin, turmeric, tomato, and 1 tsp oil.',
  },
  // 13. Green Mustard Saag (Rayo ko Saag)
  {
    id: 'db_saag',
    keywords: ['saag', 'rayo ko saag', 'spinach', 'mustard greens', 'palungo', 'rayo'],
    name: 'Green Saag (Mustard Greens / Spinach)',
    nepaliName: 'साग',
    defaultPortion: '1 serving (100g cooked)',
    grams: 100,
    kcal: 60,
    p: 2.8,
    c: 4.5,
    f: 3.2,
    fib: 3.2,
    micros: { ironMg: 2.2, calciumMg: 120, vitAIu: 1800, vitCMg: 25 },
    category: 'vegetable',
    preparationAssumption: 'Wilted with garlic, dry red chili, and 1 tsp mustard oil.',
  },
  // 14. Cauliflower & Potato (Cauli Aloo Tarkari)
  {
    id: 'db_cauli_aloo',
    keywords: ['cauli aloo', 'cauliflower', 'gobi aloo', 'cauli tarkari'],
    name: 'Cauliflower & Potato Curry (Cauli Aloo)',
    nepaliName: 'काउली आलु तरकारी',
    defaultPortion: '1 bowl (140g)',
    grams: 140,
    kcal: 115,
    p: 3.2,
    c: 16.5,
    f: 4.0,
    fib: 3.8,
    micros: { vitCMg: 35, potassiumMg: 360, ironMg: 1.2 },
    category: 'vegetable',
    preparationAssumption: 'Lightly sauteed and simmered with spices and 1 tsp oil.',
  },
  // 15. Cabbage Tarkari (Bandha ko Tarkari)
  {
    id: 'db_bandha',
    keywords: ['bandha', 'cabbage', 'bandha ko tarkari', 'patta gobi'],
    name: 'Spiced Cabbage Tarkari (Bandha)',
    nepaliName: 'बन्दाको तरकारी',
    defaultPortion: '1 bowl (120g)',
    grams: 120,
    kcal: 75,
    p: 2.1,
    c: 8.5,
    f: 3.5,
    fib: 3.0,
    micros: { vitCMg: 28, potassiumMg: 240 },
    category: 'vegetable',
    preparationAssumption: 'Sauteed with mustard seeds and turmeric with 1 tsp oil.',
  },
  // 16. Gundruk & Gundruk Jhol
  {
    id: 'db_gundruk',
    keywords: ['gundruk', 'gundruk jhol', 'gundruk bhatmas', 'fermented leafy greens'],
    name: 'Gundruk Jhol (with Bhatmas)',
    nepaliName: 'गुन्द्रुकको झोल',
    defaultPortion: '1 bowl (150g)',
    grams: 150,
    kcal: 85,
    p: 4.8,
    c: 7.2,
    f: 3.5,
    fib: 4.1,
    micros: { ironMg: 3.8, potassiumMg: 290, vitCMg: 12 },
    category: 'vegetable',
    preparationAssumption: 'Traditional fermented dry greens simmered into tangy soup with crushed soybeans and 0.5 tsp oil.',
  },
  // 17. Aloo Tama Bodi
  {
    id: 'db_aloo_tama',
    keywords: ['aloo tama', 'tama', 'bodi', 'aloo tama bodi', 'bamboo shoot curry'],
    name: 'Aloo Tama Bodi (Potato, Bamboo Shoot & Black-eyed Peas)',
    nepaliName: 'आलु तामा बोडी',
    defaultPortion: '1 bowl (160g)',
    grams: 160,
    kcal: 160,
    p: 6.5,
    c: 26.0,
    f: 3.8,
    fib: 5.5,
    micros: { ironMg: 2.8, potassiumMg: 410, vitCMg: 10 },
    category: 'vegetable',
    preparationAssumption: 'Authentic sour and savory stew with fermented bamboo shoot, potatoes, and black-eyed peas.',
  },
  // 18. Chana (Chickpeas Curry / Boiled)
  {
    id: 'db_chana',
    keywords: ['chana', 'chana tarkari', 'chickpeas', 'boiled chana', 'kabuli chana', 'kala chana'],
    name: 'Spiced Chana Curry (Chickpeas)',
    nepaliName: 'चना',
    defaultPortion: '1 bowl (150g)',
    grams: 150,
    kcal: 210,
    p: 10.5,
    c: 32.0,
    f: 4.5,
    fib: 8.5,
    micros: { ironMg: 3.2, potassiumMg: 410, magnesiumMg: 52, folateMcg: 180 },
    category: 'dal_lentils',
    preparationAssumption: 'Boiled chickpeas simmered in onion-tomato gravy with 1 tsp oil.',
  },
  // 19. Bhatmas (Soybeans - Roasted / Boiled)
  {
    id: 'db_bhatmas',
    keywords: ['bhatmas', 'roasted soybean', 'bhatmas sandheko', 'soybeans', 'roasted bhatmas'],
    name: 'Roasted Bhatmas (Soybeans)',
    nepaliName: 'भटमास',
    defaultPortion: '1 handful / small katori (50g)',
    grams: 50,
    kcal: 220,
    p: 18.0,
    c: 15.0,
    f: 9.5,
    fib: 4.5,
    micros: { ironMg: 4.2, calciumMg: 130, potassiumMg: 680 },
    category: 'dal_lentils',
    preparationAssumption: 'Dry-roasted soybeans, rich in complete plant protein.',
  },
  // 20. Rajma Curry (Kidney Beans)
  {
    id: 'db_rajma',
    keywords: ['rajma', 'rajma curry', 'kidney beans'],
    name: 'Rajma Curry (Kidney Beans)',
    nepaliName: 'राजमा',
    defaultPortion: '1 bowl (160g)',
    grams: 160,
    kcal: 215,
    p: 11.8,
    c: 34.0,
    f: 3.8,
    fib: 9.2,
    micros: { ironMg: 3.4, potassiumMg: 490, folateMcg: 160 },
    category: 'dal_lentils',
    preparationAssumption: 'Slow-simmered kidney beans in ginger-garlic tomato gravy.',
  },
  // 21. Soya Chunks Curry (Nutrela)
  {
    id: 'db_soya_chunks',
    keywords: ['soya chunks', 'nutrela', 'soya tarkari', 'soya bodi', 'soya chunk'],
    name: 'Cooked Soya Chunks Curry (Nutrela)',
    nepaliName: 'सोया चंक्स',
    defaultPortion: '1 bowl (140g cooked)',
    grams: 140,
    kcal: 185,
    p: 22.5,
    c: 13.5,
    f: 3.5,
    fib: 5.8,
    micros: { ironMg: 4.8, calciumMg: 95, potassiumMg: 420 },
    category: 'dal_lentils',
    preparationAssumption: 'Textured soy protein chunks boiled and cooked in spiced gravy with 1 tsp oil.',
  },
  // 22. Boiled Egg
  {
    id: 'db_egg_boiled',
    keywords: ['egg', 'eggs', 'boiled egg', 'anda', 'boiled eggs'],
    name: 'Egg (Boiled)',
    nepaliName: 'उसिनेको अण्डा',
    defaultPortion: '1 large (50g)',
    grams: 50,
    kcal: 74,
    p: 6.3,
    c: 0.4,
    f: 5.0,
    fib: 0,
    micros: { ironMg: 0.9, vitB12Mcg: 0.5, vitDIu: 44, calciumMg: 28 },
    category: 'meat_protein',
    preparationAssumption: 'Hard-boiled whole egg with yolk and white.',
  },
  // 23. Fried Egg / Omelette
  {
    id: 'db_egg_fried',
    keywords: ['fried egg', 'omelette', 'omlet', 'anda fry'],
    name: 'Egg (Fried / Omelette)',
    nepaliName: 'अण्डा फ्राई / अम्लेट',
    defaultPortion: '1 large egg (55g)',
    grams: 55,
    kcal: 105,
    p: 6.5,
    c: 0.6,
    f: 8.5,
    fib: 0,
    micros: { ironMg: 1.0, vitB12Mcg: 0.5, vitDIu: 44 },
    category: 'meat_protein',
    preparationAssumption: 'Pan-fried with 1 tsp oil/butter.',
  },
  // 24. Nepali Chicken Curry
  {
    id: 'db_chicken_curry',
    keywords: ['chicken curry', 'kukhura ko masu', 'chicken tarkari', 'masu', 'chicken'],
    name: 'Nepali Chicken Curry (with gravy)',
    nepaliName: 'कुखुराको मासु',
    defaultPortion: '1 bowl (160g cooked)',
    grams: 160,
    kcal: 250,
    p: 27.0,
    c: 4.5,
    f: 14.0,
    fib: 0.9,
    micros: { ironMg: 2.0, vitB12Mcg: 0.7, potassiumMg: 310, sodiumMg: 420 },
    category: 'meat_protein',
    preparationAssumption: 'Bone-in pieces stewed in onion, ginger, garlic, and tomato curry with 1.5 tsp oil.',
  },
  // 25. Goat Meat Curry (Khasi ko Masu)
  {
    id: 'db_mutton_curry',
    keywords: ['mutton', 'khasi ko masu', 'goat meat', 'mutton curry', 'goat curry'],
    name: 'Nepali Mutton / Goat Meat Curry (Khasi ko Masu)',
    nepaliName: 'खसीको मासु',
    defaultPortion: '1 bowl (150g cooked)',
    grams: 150,
    kcal: 310,
    p: 26.5,
    c: 3.5,
    f: 21.0,
    fib: 0.6,
    micros: { ironMg: 3.2, zincMg: 4.5, vitB12Mcg: 2.1, potassiumMg: 340 },
    category: 'meat_protein',
    preparationAssumption: 'Slow-simmered tender goat meat in rich aromatic spices and 1.5 tsp oil.',
  },
  // 26. Fish Curry (Machha ko Jhol)
  {
    id: 'db_fish_curry',
    keywords: ['fish curry', 'machha', 'machha ko jhol', 'fish'],
    name: 'Nepali Fish Curry (Machha ko Jhol)',
    nepaliName: 'माछाको झोल',
    defaultPortion: '1 bowl (150g)',
    grams: 150,
    kcal: 190,
    p: 22.0,
    c: 3.0,
    f: 9.5,
    fib: 0.5,
    micros: { vitDIu: 110, potassiumMg: 380, ironMg: 1.4 },
    category: 'meat_protein',
    preparationAssumption: 'Pan-seared river or carp fish simmered in tangy mustard-tomato gravy.',
  },
  // 27. Paneer Tarkari / Matar Paneer
  {
    id: 'db_paneer',
    keywords: ['paneer', 'matar paneer', 'paneer tarkari', 'cottage cheese'],
    name: 'Matar Paneer Curry',
    nepaliName: 'मटर पनिर',
    defaultPortion: '1 bowl (150g)',
    grams: 150,
    kcal: 265,
    p: 12.8,
    c: 12.0,
    f: 18.5,
    fib: 2.5,
    micros: { calciumMg: 280, ironMg: 1.5, sodiumMg: 360 },
    category: 'dairy',
    preparationAssumption: 'Fresh paneer cubes and green peas in spiced onion-tomato gravy with 1.5 tsp oil.',
  },
  // 28. Steamed Chicken Momo
  {
    id: 'db_momo_chicken',
    keywords: ['chicken momo', 'momo', 'steamed momo', 'mo:mo', 'chicken momos'],
    name: 'Steamed Chicken Momo (with Achar)',
    nepaliName: 'चिकेन म:म',
    defaultPortion: '1 plate (10 pieces / 220g)',
    grams: 220,
    kcal: 380,
    p: 22.0,
    c: 45.0,
    f: 12.5,
    fib: 2.5,
    micros: { ironMg: 2.4, sodiumMg: 680, potassiumMg: 290 },
    category: 'snack',
    preparationAssumption: 'Steamed minced chicken dumplings served with sesame-tomato chutney.',
  },
  // 29. Steamed Veg Momo
  {
    id: 'db_momo_veg',
    keywords: ['veg momo', 'vegetable momo', 'veg momos'],
    name: 'Steamed Veg Momo (with Achar)',
    nepaliName: 'भेज म:म',
    defaultPortion: '1 plate (10 pieces / 220g)',
    grams: 220,
    kcal: 310,
    p: 8.5,
    c: 49.0,
    f: 8.5,
    fib: 4.8,
    micros: { ironMg: 2.1, sodiumMg: 590, vitCMg: 15 },
    category: 'snack',
    preparationAssumption: 'Steamed shredded cabbage, carrot, onion, and paneer/soy filling.',
  },
  // 30. Sel Roti
  {
    id: 'db_sel_roti',
    keywords: ['sel roti', 'selroti', 'sel'],
    name: 'Traditional Sel Roti',
    nepaliName: 'सेल रोटी',
    defaultPortion: '1 ring (60g)',
    grams: 60,
    kcal: 240,
    p: 2.8,
    c: 38.0,
    f: 8.5,
    fib: 1.0,
    micros: { ironMg: 0.8 },
    category: 'snack',
    preparationAssumption: 'Deep-fried fermented rice flour ring with light sugar and cardamom.',
  },
  // 31. Samosa
  {
    id: 'db_samosa',
    keywords: ['samosa', 'singada', 'samosas'],
    name: 'Samosa (Potato & Pea filling)',
    nepaliName: 'समोसा',
    defaultPortion: '1 piece (80g)',
    grams: 80,
    kcal: 220,
    p: 3.8,
    c: 26.0,
    f: 11.5,
    fib: 2.1,
    micros: { sodiumMg: 280, ironMg: 1.1 },
    category: 'snack',
    preparationAssumption: 'Fried pastry shell with spiced potato and pea stuffing.',
  },
  // 32. Chatpate
  {
    id: 'db_chatpate',
    keywords: ['chatpate', 'chatpata', 'nepali chatpate'],
    name: 'Nepali Street-Style Chatpate',
    nepaliName: 'चटपटे',
    defaultPortion: '1 plate / cone (120g)',
    grams: 120,
    kcal: 225,
    p: 6.5,
    c: 38.0,
    f: 5.5,
    fib: 3.5,
    micros: { ironMg: 2.8, vitCMg: 18, sodiumMg: 620 },
    category: 'snack',
    preparationAssumption: 'Puffed rice, crushed wai wai, boiled potatoes, chickpeas, raw onion, tomato, lemon juice, and pungent mustard oil.',
  },
  // 33. Panipuri
  {
    id: 'db_panipuri',
    keywords: ['panipuri', 'pani puri', 'golgappa'],
    name: 'Pani Puri (with spiced tamarind mint water)',
    nepaliName: 'पानीपुरी',
    defaultPortion: '1 plate (8 puris / 180g)',
    grams: 180,
    kcal: 195,
    p: 3.5,
    c: 34.0,
    f: 5.0,
    fib: 2.2,
    micros: { ironMg: 1.5, sodiumMg: 580 },
    category: 'snack',
    preparationAssumption: 'Crispy fried hollow dough shells filled with spiced potato-chickpea mash and tangy herb water.',
  },
  // 34. Aloo Chop / Pakoda
  {
    id: 'db_pakoda',
    keywords: ['pakoda', 'pakora', 'aloo chop', 'vegetable pakoda'],
    name: 'Vegetable Pakoda / Aloo Chop',
    nepaliName: 'पकौडा / आलु चप',
    defaultPortion: '1 serving (80g)',
    grams: 80,
    kcal: 210,
    p: 4.8,
    c: 21.0,
    f: 12.0,
    fib: 2.8,
    micros: { ironMg: 1.4, sodiumMg: 310 },
    category: 'snack',
    preparationAssumption: 'Gram flour (besan) battered vegetables deep-fried in oil.',
  },
  // 35. Sukuti Fry (Dried Meat)
  {
    id: 'db_sukuti',
    keywords: ['sukuti', 'sukuti fry', 'dried meat'],
    name: 'Buff / Goat Sukuti Fry',
    nepaliName: 'सुकुटी',
    defaultPortion: '1 small plate (70g)',
    grams: 70,
    kcal: 230,
    p: 32.0,
    c: 3.0,
    f: 9.8,
    fib: 0.5,
    micros: { ironMg: 4.5, zincMg: 5.2, potassiumMg: 350 },
    category: 'meat_protein',
    preparationAssumption: 'Sun-dried cured meat flash-fried with ginger, garlic, green chilies, and onions.',
  },
  // 36. Bara / Wo (Lentil Patty)
  {
    id: 'db_bara',
    keywords: ['bara', 'wo', 'nepali bara', 'lentil pancake'],
    name: 'Traditional Bara / Wo (Lentil Pancake)',
    nepaliName: 'बारा / व:',
    defaultPortion: '1 piece (65g)',
    grams: 65,
    kcal: 145,
    p: 7.2,
    c: 19.5,
    f: 4.2,
    fib: 3.5,
    micros: { ironMg: 2.2, folateMcg: 80 },
    category: 'snack',
    preparationAssumption: 'Ground black/green lentil batter pan-toasted with minimal oil.',
  },
  // 37. Tomato Sesame Achar (Golbheda ko Achar)
  {
    id: 'db_achar_tomato',
    keywords: ['achar', 'golbheda ko achar', 'tomato achar', 'tomato chutney', 'chutney'],
    name: 'Tomato & Sesame Achar (Golbheda ko Achar)',
    nepaliName: 'गोलभेँडाको अचार',
    defaultPortion: '2 tablespoons (40g)',
    grams: 40,
    kcal: 45,
    p: 1.2,
    c: 4.0,
    f: 2.8,
    fib: 1.2,
    micros: { vitCMg: 12, potassiumMg: 110, calciumMg: 45 },
    category: 'fat_condiment',
    preparationAssumption: 'Charred or boiled tomatoes ground with roasted sesame (til), timur, green chili, and cilantro.',
  },
  // 38. Spiced Milk Tea (Chiya with light sugar)
  {
    id: 'db_chiya_milk',
    keywords: ['milk tea', 'chiya', 'chai', 'tea with milk', 'dudh chiya', 'nepali tea'],
    name: 'Milk Tea / Chiya (with light sugar)',
    nepaliName: 'दूध चिया',
    defaultPortion: '1 cup (150ml)',
    grams: 150,
    kcal: 85,
    p: 2.5,
    c: 11.0,
    f: 3.2,
    fib: 0,
    micros: { calciumMg: 85, potassiumMg: 95 },
    category: 'beverage',
    preparationAssumption: 'Boiled with equal parts cow milk and water, 1 standard teaspoon sugar (4g).',
  },
  // 39. Black Tea (Kalo Chiya - sugar-free)
  {
    id: 'db_chiya_black',
    keywords: ['black tea', 'kalo chiya', 'lemon tea', 'red tea', 'sugar free tea'],
    name: 'Black Tea / Kalo Chiya (sugar-free)',
    nepaliName: 'कालो चिया',
    defaultPortion: '1 cup (150ml)',
    grams: 150,
    kcal: 2,
    p: 0.1,
    c: 0.4,
    f: 0,
    fib: 0,
    micros: { potassiumMg: 35 },
    category: 'beverage',
    preparationAssumption: 'Brewed black tea leaves or ginger slices without sugar or milk.',
  },
  // 40. Fresh Milk (Dudh)
  {
    id: 'db_milk',
    keywords: ['milk', 'dudh', 'glass of milk', 'cow milk', 'buffalo milk'],
    name: 'Fresh Boiled Milk (Dudh)',
    nepaliName: 'दूध',
    defaultPortion: '1 glass (200ml)',
    grams: 200,
    kcal: 130,
    p: 6.8,
    c: 9.8,
    f: 7.0,
    fib: 0,
    micros: { calciumMg: 240, vitB12Mcg: 0.9, potassiumMg: 280 },
    category: 'dairy',
    preparationAssumption: 'Whole boiled milk.',
  },
  // 41. Plain Dahi / Curd (Yogurt)
  {
    id: 'db_dahi',
    keywords: ['dahi', 'curd', 'yogurt', 'plain yogurt'],
    name: 'Plain Dahi / Curd (Yogurt)',
    nepaliName: 'दही',
    defaultPortion: '1 small katori (120g)',
    grams: 120,
    kcal: 95,
    p: 4.8,
    c: 6.0,
    f: 5.8,
    fib: 0,
    micros: { calciumMg: 180, vitB12Mcg: 0.6, potassiumMg: 190 },
    category: 'dairy',
    preparationAssumption: 'Fresh whole milk curd, naturally fermented with live cultures.',
  },
  // 42. Pure Ghee (1 tsp)
  {
    id: 'db_ghee',
    keywords: ['ghee', 'ghiu', 'clarified butter'],
    name: 'Pure Desi Ghee (Ghiu)',
    nepaliName: 'घ्यू',
    defaultPortion: '1 teaspoon (5g)',
    grams: 5,
    kcal: 45,
    p: 0,
    c: 0,
    f: 5.0,
    fib: 0,
    micros: { vitAIu: 150 },
    category: 'fat_condiment',
    preparationAssumption: 'Pure traditional clarified butter fat.',
  },
  // 43. Mustard / Cooking Oil (1 tsp)
  {
    id: 'db_oil',
    keywords: ['oil', 'mustard oil', 'tori ko tel', 'cooking oil'],
    name: 'Mustard Cooking Oil (Tel)',
    nepaliName: 'तोरीको तेल',
    defaultPortion: '1 teaspoon (5g)',
    grams: 5,
    kcal: 44,
    p: 0,
    c: 0,
    f: 5.0,
    fib: 0,
    category: 'fat_condiment',
    preparationAssumption: 'Standard vegetable cooking oil.',
  },
  // 44. Sliced Bread (Brown or White)
  {
    id: 'db_bread',
    keywords: ['bread', 'slice of bread', 'toast', 'pauroti', 'breads'],
    name: 'Bread Slice (Brown or White)',
    nepaliName: 'पाउरोटी',
    defaultPortion: '1 slice (30g)',
    grams: 30,
    kcal: 75,
    p: 2.6,
    c: 13.5,
    f: 1.0,
    fib: 1.2,
    micros: { ironMg: 0.8, sodiumMg: 140 },
    category: 'staple',
    preparationAssumption: 'Standard bakery bread slice.',
  },
  // 45. Banana
  {
    id: 'db_banana',
    keywords: ['banana', 'kera', 'bananas'],
    name: 'Banana (Ripe)',
    nepaliName: 'केरा',
    defaultPortion: '1 medium (118g peeled)',
    grams: 118,
    kcal: 105,
    p: 1.3,
    c: 27.0,
    f: 0.3,
    fib: 3.1,
    micros: { potassiumMg: 422, vitCMg: 10.3, magnesiumMg: 32 },
    category: 'staple',
    preparationAssumption: 'Raw fresh peeled banana.',
  },
  // 46. Apple
  {
    id: 'db_apple',
    keywords: ['apple', 'syau', 'apples'],
    name: 'Apple (Fresh)',
    nepaliName: 'स्याउ',
    defaultPortion: '1 medium (150g)',
    grams: 150,
    kcal: 78,
    p: 0.4,
    c: 20.6,
    f: 0.3,
    fib: 3.6,
    micros: { potassiumMg: 160, vitCMg: 7.0 },
    category: 'staple',
    preparationAssumption: 'Raw unpeeled apple.',
  },
  // 47. Cooked Oatmeal
  {
    id: 'db_oats',
    keywords: ['oats', 'oatmeal'],
    name: 'Cooked Oatmeal (with milk)',
    nepaliName: 'ओट्स',
    defaultPortion: '1 bowl (180g)',
    grams: 180,
    kcal: 180,
    p: 7.5,
    c: 30.0,
    f: 3.5,
    fib: 4.2,
    micros: { ironMg: 1.8, magnesiumMg: 60, calciumMg: 120 },
    category: 'staple',
    preparationAssumption: 'Rolled oats cooked with whole milk, no refined sugar added.',
  },
  // 48. Roasted Peanuts / Badam
  {
    id: 'db_peanuts',
    keywords: ['peanuts', 'badam', 'roasted peanuts', 'groundnuts'],
    name: 'Roasted Peanuts (Badam)',
    nepaliName: 'बदाम',
    defaultPortion: '1 handful (30g)',
    grams: 30,
    kcal: 175,
    p: 7.8,
    c: 4.8,
    f: 14.8,
    fib: 2.4,
    micros: { magnesiumMg: 50, potassiumMg: 210, ironMg: 1.3 },
    category: 'snack',
    preparationAssumption: 'Dry-roasted in shell or peeled.',
  },
];

/**
 * Natural language meal parser that recognizes:
 * - Multiple items in one entry (commas, newlines, 'and', 'with', '+', '&')
 * - Household portions: katori, bowl, plate, cup, glass, piece, slice, handful, serving, spoon, tsp, tbsp, thali, ring
 * - Measured weights & volumes: 50g, 150g, 200 grams, 250 ml, etc.
 * - Preparation details: "with ghee", "fried", "steamed", "sugar-free", "without oil"
 * - Numeric words & fractions: "half", "one", "two", "three", "four", "1/2", "1.5", etc.
 */
export function parseNaturalLanguageMeal(text: string): {
  items: FoodItem[];
  uncertaintyNotes: string[];
  assumptions: string[];
} {
  // Normalize punctuation and linebreaks
  const normalized = text
    .replace(/[\n\r]+/g, ' and ')
    .replace(/[;+&]/g, ' and ')
    .replace(/,\s*/g, ' and ');

  const rawSegments = normalized
    .split(/\s+and\s+|\s+with\s+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0);

  const items: FoodItem[] = [];
  const uncertaintyNotes: string[] = [];
  const assumptions: string[] = [];

  for (const segment of rawSegments) {
    // Skip mere filler words
    if (['i', 'had', 'ate', 'for', 'breakfast', 'lunch', 'dinner', 'snack', 'a', 'an', 'the', 'some'].includes(segment)) {
      continue;
    }

    let matchedEntry: FoodCompositionEntry | null = null;
    let matchedKwLength = 0;

    // Find longest keyword match in catalog
    for (const entry of COMMON_FOOD_DATABASE) {
      for (const kw of entry.keywords) {
        const regex = new RegExp(`\\b${kw.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i');
        if (regex.test(segment)) {
          if (kw.length > matchedKwLength) {
            matchedEntry = entry;
            matchedKwLength = kw.length;
          }
        }
      }
    }

    if (matchedEntry) {
      // 1. Check for exact measured grams or ml (e.g. "200g", "150 grams", "250ml")
      const gramMatch = segment.match(/(\d+(?:\.\d+)?)\s*(?:g|grams?|gm)\b/i);
      const mlMatch = segment.match(/(\d+(?:\.\d+)?)\s*(?:ml|milliliters?)\b/i);

      let quantity = 1;
      let isMeasured = false;
      let grams = matchedEntry.grams;
      let portionDescription = matchedEntry.defaultPortion;
      let unit = 'portion';

      if (gramMatch) {
        grams = Number(gramMatch[1]);
        quantity = Math.round((grams / matchedEntry.grams) * 10) / 10;
        portionDescription = `${grams}g measured weight`;
        unit = 'grams';
        isMeasured = true;
      } else if (mlMatch) {
        grams = Number(mlMatch[1]);
        quantity = Math.round((grams / matchedEntry.grams) * 10) / 10;
        portionDescription = `${grams}ml measured volume`;
        unit = 'ml';
        isMeasured = true;
      } else {
        // 2. Parse word quantities and numbers
        // Fractions e.g. "1/2", "1/4", "3/4", "1.5"
        const fractionMatch = segment.match(/\b(\d+)\/(\d+)\b/);
        const floatMatch = segment.match(/\b(\d+\.\d+)\b/);
        const wordMatch = segment.match(/\b(half|quarter|one|two|three|four|five|six|seven|eight|ten|single|double|triple|a|an)\b/i);
        const integerMatch = segment.match(/\b(\d+)\b/);

        if (fractionMatch) {
          quantity = Number(fractionMatch[1]) / Number(fractionMatch[2]);
        } else if (floatMatch) {
          quantity = Number(floatMatch[1]);
        } else if (wordMatch) {
          const w = wordMatch[1].toLowerCase();
          if (w === 'half') quantity = 0.5;
          else if (w === 'quarter') quantity = 0.25;
          else if (w === 'one' || w === 'single' || w === 'a' || w === 'an') quantity = 1;
          else if (w === 'two' || w === 'double') quantity = 2;
          else if (w === 'three' || w === 'triple') quantity = 3;
          else if (w === 'four') quantity = 4;
          else if (w === 'five') quantity = 5;
          else if (w === 'six') quantity = 6;
          else if (w === 'seven') quantity = 7;
          else if (w === 'eight') quantity = 8;
          else if (w === 'ten') quantity = 10;
        } else if (integerMatch) {
          quantity = Number(integerMatch[1]);
        }

        // Household portion recognition
        const unitMatch = segment.match(/\b(katori|katoris|bowl|bowls|plate|plates|cup|cups|glass|glasses|piece|pieces|slice|slices|handful|handfuls|serving|servings|spoon|spoons|tsp|tbsp|thali|ring|rings)\b/i);
        if (unitMatch) {
          unit = unitMatch[1].toLowerCase();
          portionDescription = `${quantity} ${unit}`;
        } else {
          portionDescription = `${quantity} × ${matchedEntry.defaultPortion}`;
        }

        grams = Math.round(matchedEntry.grams * quantity);
      }

      // Preparation assumptions adjustment
      let calMultiplier = 1;
      let fatDelta = 0;
      let prepNote = matchedEntry.preparationAssumption || '';

      if (segment.includes('sugar-free') || segment.includes('without sugar') || segment.includes('no sugar')) {
        if (matchedEntry.id === 'db_chiya_milk') {
          calMultiplier = 0.65; // removes 4g refined sugar
          prepNote += ' (Prepared sugar-free, refined sugar subtracted).';
        }
      }
      if (segment.includes('with ghee') || segment.includes('1 tsp ghee')) {
        fatDelta += 5;
        calMultiplier += 0.08;
        prepNote += ' (Includes added pure desi ghee).';
      }
      if (segment.includes('deep fried') || segment.includes('fried')) {
        if (!matchedEntry.preparationAssumption?.includes('fried')) {
          fatDelta += 6;
          prepNote += ' (Assumed deep/pan fried with added oil).';
        }
      }

      const ratio = grams / matchedEntry.grams;
      const calculatedKcal = Math.round(matchedEntry.kcal * ratio * calMultiplier + fatDelta * 9);
      const calculatedP = Math.round(matchedEntry.p * ratio * 10) / 10;
      const calculatedC = Math.round(matchedEntry.c * ratio * 10) / 10;
      const calculatedF = Math.round((matchedEntry.f * ratio + fatDelta) * 10) / 10;
      const calculatedFib = Math.round(matchedEntry.fib * ratio * 10) / 10;

      const foodItem: FoodItem = {
        id: 'fi_' + Math.random().toString(36).substring(2, 9),
        name: matchedEntry.name,
        portionDescription,
        quantity,
        unit,
        gramsEstimated: grams,
        calories: calculatedKcal,
        protein: calculatedP,
        carbs: calculatedC,
        fat: calculatedF,
        fiber: calculatedFib,
        confidence: isMeasured ? 'high' : 'medium',
        source: isMeasured ? 'measured' : 'verified_db',
        micronutrients: matchedEntry.micros
          ? {
              ironMg: matchedEntry.micros.ironMg ? Math.round(matchedEntry.micros.ironMg * ratio * 10) / 10 : undefined,
              calciumMg: matchedEntry.micros.calciumMg ? Math.round(matchedEntry.micros.calciumMg * ratio) : undefined,
              potassiumMg: matchedEntry.micros.potassiumMg ? Math.round(matchedEntry.micros.potassiumMg * ratio) : undefined,
              magnesiumMg: matchedEntry.micros.magnesiumMg ? Math.round(matchedEntry.micros.magnesiumMg * ratio) : undefined,
              sodiumMg: matchedEntry.micros.sodiumMg ? Math.round(matchedEntry.micros.sodiumMg * ratio) : undefined,
              zincMg: matchedEntry.micros.zincMg ? Math.round(matchedEntry.micros.zincMg * ratio * 10) / 10 : undefined,
              vitAIu: matchedEntry.micros.vitAIu ? Math.round(matchedEntry.micros.vitAIu * ratio) : undefined,
              vitCMg: matchedEntry.micros.vitCMg ? Math.round(matchedEntry.micros.vitCMg * ratio) : undefined,
              vitDIu: matchedEntry.micros.vitDIu ? Math.round(matchedEntry.micros.vitDIu * ratio) : undefined,
              vitB12Mcg: matchedEntry.micros.vitB12Mcg ? Math.round(matchedEntry.micros.vitB12Mcg * ratio * 10) / 10 : undefined,
              folateMcg: matchedEntry.micros.folateMcg ? Math.round(matchedEntry.micros.folateMcg * ratio) : undefined,
            }
          : undefined,
        notes: prepNote,
      };

      items.push(foodItem);
      if (prepNote) {
        assumptions.push(`${matchedEntry.name}: ${prepNote}`);
      }
    } else if (segment.length > 2) {
      // Unrecognized phrase — standard baseline estimate clearly flagged
      items.push({
        id: 'fi_' + Math.random().toString(36).substring(2, 9),
        name: segment.charAt(0).toUpperCase() + segment.slice(1),
        portionDescription: '1 standard mixed serving (provisional)',
        quantity: 1,
        unit: 'serving',
        gramsEstimated: 140,
        calories: 175,
        protein: 5.0,
        carbs: 24.0,
        fat: 6.5,
        fiber: 2.5,
        confidence: 'estimated',
        source: 'ai_text',
        isAmbiguous: true,
        notes: 'Unrecognized food phrase. Estimated as standard mixed South Asian dish (~175 kcal). Please review ingredients.',
      });
      uncertaintyNotes.push(`Could not find an exact verified database match for "${segment}". Estimated as standard mixed dish. Tap the item to correct its portion and macros.`);
    }
  }

  if (assumptions.length > 0) {
    uncertaintyNotes.unshift('South Asian food composition baseline assumptions applied (including cooking oil and customary gravies).');
  }

  return {
    items,
    uncertaintyNotes,
    assumptions,
  };
}

/**
 * Validates health target safety for under-18 users
 */
export function validateHealthTargetSafety(profile: UserProfile, targets: UserTargets): {
  isAgeSafe: boolean;
  warnings: string[];
} {
  const warnings: string[] = [];

  if (profile.isUnder18) {
    if (targets.dailyCalories && targets.dailyCalories < 1800) {
      warnings.push('For young individuals under 18, caloric deficit targets are not recommended. Prioritize balanced whole foods, steady growth, hydration, and active habits.');
    }
  }

  return {
    isAgeSafe: warnings.length === 0,
    warnings,
  };
}

/**
 * Fast search helper for the food database
 */
export function searchFoodDatabase(query: string, category?: string): FoodCompositionEntry[] {
  const cleanQ = query.trim().toLowerCase();
  return COMMON_FOOD_DATABASE.filter((entry) => {
    if (category && category !== 'all' && entry.category !== category) {
      return false;
    }
    if (!cleanQ) return true;
    return (
      entry.name.toLowerCase().includes(cleanQ) ||
      (entry.nepaliName && entry.nepaliName.includes(cleanQ)) ||
      entry.keywords.some((k) => k.toLowerCase().includes(cleanQ))
    );
  });
}

export interface AiNutritionCalculationResult {
  items: FoodItem[];
  uncertaintyNotes: string[];
  assumptions: string[];
  mealTitle?: string;
  suggestedMealType?: string;
  modelUsed?: string;
  isAiComputed: boolean;
}

/**
 * Calculates meal nutrition using the flagship Gemini 4 Argon model
 * grounded in USDA FoodData Central and ICMR-NIN IFCT standards.
 * Falls back to verified local food composition database if offline.
 */
export async function calculateMealWithStrongAi(
  text: string,
  mealType?: string
): Promise<AiNutritionCalculationResult> {
  if (!text || !text.trim()) {
    return {
      items: [],
      uncertaintyNotes: [],
      assumptions: [],
      isAiComputed: false,
    };
  }

  try {
    const res = await fetch('/api/calculate-nutrition-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: text.trim(),
        mealType,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.items) && data.items.length > 0) {
        return {
          items: data.items,
          uncertaintyNotes: data.uncertaintyNotes || [],
          assumptions: data.oilAndSauceAssumptions || [],
          mealTitle: data.mealTitle,
          suggestedMealType: data.suggestedMealType,
          modelUsed: data.modelUsed || 'gemini-4-argon',
          isAiComputed: true,
        };
      }
    }
  } catch (err) {
    console.warn('AI nutrition calculation endpoint unreachable, using verified local database:', err);
  }

  // Graceful verified local database fallback
  const fallback = parseNaturalLanguageMeal(text);
  return {
    items: fallback.items,
    uncertaintyNotes: fallback.uncertaintyNotes,
    assumptions: fallback.assumptions,
    isAiComputed: false,
  };
}

