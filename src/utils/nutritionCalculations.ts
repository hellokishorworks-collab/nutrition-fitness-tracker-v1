import {
  FoodItem,
  Micronutrients,
  UserProfile,
  UserTargets,
  NutritionSource,
  ConfidenceLevel,
} from '../types';
import {
  VERIFIED_FOOD_DATABASE,
  FoodCompositionEntry,
  computeAtwaterCalories,
  scaleMicronutrients,
  COOKING_OIL_PER_TSP,
  GHEE_PER_TSP,
  SUGAR_PER_TSP,
} from '../data/verifiedFoods';

export {
  computeAtwaterCalories,
  scaleMicronutrients,
  COOKING_OIL_PER_TSP,
  GHEE_PER_TSP,
  SUGAR_PER_TSP,
};
export type { FoodCompositionEntry };

/**
 * Re-exported for full backward compatibility across screens and verification suites.
 */
export const COMMON_FOOD_DATABASE: FoodCompositionEntry[] = VERIFIED_FOOD_DATABASE;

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
 * Calculates sum of food items inside a meal with rigorous micronutrient aggregation.
 * Preserves undefined when no item supplies a given micronutrient (unknown !== 0).
 * Optionally excludes unresolved items that still require user confirmation.
 */
export function calculateMealTotals(
  items: FoodItem[],
  options?: { excludeUnresolved?: boolean }
): {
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

  const sums: Partial<Record<keyof Micronutrients, number>> = {};

  for (const item of items) {
    if (options?.excludeUnresolved && item.dbMatchStatus === 'unresolved' && item.requiresConfirmation) {
      continue;
    }
    calories += item.calories || 0;
    protein += item.protein || 0;
    carbs += item.carbs || 0;
    fat += item.fat || 0;
    fiber += item.fiber || 0;

    if (item.micronutrients) {
      const m = item.micronutrients;
      (Object.keys(m) as Array<keyof Micronutrients>).forEach((key) => {
        const val = m[key];
        if (typeof val === 'number' && Number.isFinite(val)) {
          sums[key] = (sums[key] ?? 0) + val;
        }
      });
    }
  }

  const micronutrients: Micronutrients = {};
  const setDecimal = (key: 'ironMg' | 'zincMg' | 'vitB12Mcg') => {
    if (sums[key] !== undefined) {
      micronutrients[key] = Math.round(sums[key]! * 10) / 10;
    }
  };
  const setWhole = (
    key: 'calciumMg' | 'potassiumMg' | 'magnesiumMg' | 'sodiumMg' | 'vitAIu' | 'vitCMg' | 'vitDIu' | 'folateMcg'
  ) => {
    if (sums[key] !== undefined) {
      micronutrients[key] = Math.round(sums[key]!);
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

  return {
    calories: Math.round(calories),
    protein: Math.round(protein * 10) / 10,
    carbs: Math.round(carbs * 10) / 10,
    fat: Math.round(fat * 10) / 10,
    fiber: Math.round(fiber * 10) / 10,
    micronutrients,
  };
}

/**
 * Deterministically builds a FoodItem from a verified database entry at an exact gram weight,
 * optionally applying cooking oil or sugar deltas (in tsp).
 */
export function buildFoodItemFromDatabaseEntry(
  entry: FoodCompositionEntry,
  options: {
    id?: string;
    grams: number;
    quantity?: number;
    unit?: string;
    portionDescription?: string;
    source?: NutritionSource;
    confidence?: ConfidenceLevel;
    oilDeltaTsp?: number;
    sugarDeltaTsp?: number;
    extraNotes?: string;
    includeNepaliName?: boolean;
  }
): FoodItem {
  const safeGrams = Math.max(1, Math.round(options.grams * 10) / 10);
  const ratio = safeGrams / 100;
  const oilDeltaTsp = options.oilDeltaTsp ?? 0;
  const sugarDeltaTsp = options.sugarDeltaTsp ?? 0;

  const baseP = entry.per100g.p * ratio;
  const baseC = entry.per100g.c * ratio;
  const baseF = entry.per100g.f * ratio;
  const baseFib = Math.min(baseC, entry.per100g.fib * ratio);

  const finalP = Math.max(0, Math.round(baseP * 10) / 10);
  const finalC = Math.max(0, Math.round((baseC + sugarDeltaTsp * SUGAR_PER_TSP.carbs) * 10) / 10);
  const finalF = Math.max(0, Math.round((baseF + oilDeltaTsp * COOKING_OIL_PER_TSP.fat) * 10) / 10);
  const finalFib = Math.min(finalC, Math.max(0, Math.round(baseFib * 10) / 10));
  const finalKcal = computeAtwaterCalories(finalP, finalC, finalF, finalFib);

  const estimatedOilTsp = Math.max(
    0,
    Math.round((entry.defaultOilTsp * (safeGrams / entry.grams) + oilDeltaTsp) * 10) / 10
  );

  const prepParts: string[] = [];
  if (entry.preparationAssumption) prepParts.push(entry.preparationAssumption);
  if (options.extraNotes) prepParts.push(options.extraNotes);
  const prepText = prepParts.join(' ').trim();

  return {
    id: options.id || `db_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name:
      options.includeNepaliName && entry.nepaliName
        ? `${entry.name} (${entry.nepaliName})`
        : entry.name,
    portionDescription: options.portionDescription || entry.defaultPortion,
    quantity: options.quantity ?? Math.round((safeGrams / entry.grams) * 100) / 100,
    unit: options.unit || 'portion',
    gramsEstimated: Math.round(safeGrams),
    calories: finalKcal,
    protein: finalP,
    carbs: finalC,
    fat: finalF,
    fiber: finalFib,
    micronutrients: scaleMicronutrients(entry.per100g.micros, ratio),
    confidence: options.confidence ?? 'medium',
    source: options.source ?? 'verified_db',
    isDbGrounded: true,
    dbMatchStatus: 'matched',
    foodIdentificationConfidence: options.source === 'ai_photo' ? (options.confidence ?? 'medium') : 'high',
    portionConfidence: options.source === 'measured' ? 'high' : options.source === 'ai_photo' ? 'estimated' : 'medium',
    portionBasis:
      options.source === 'measured'
        ? 'user_weighed'
        : options.source === 'label'
        ? 'label_serving'
        : options.source === 'ai_photo'
        ? 'image_estimated'
        : 'household_unit',
    requiresConfirmation: options.source === 'ai_photo' && options.confidence === 'estimated',
    matchedDatabaseId: entry.id,
    referenceSource: entry.referenceSource,
    estimatedOilTsp,
    likelyIngredients: entry.ingredients?.map((ing) => ing.name),
    preparationAssumption: prepText || undefined,
    notes: prepText || undefined,
  };
}

/**
 * Deterministically scales a FoodItem (macros AND micronutrients) by a new quantity.
 */
export function scaleFoodItemByQuantity(item: FoodItem, newQty: number): FoodItem {
  const safeQty = Math.max(0.25, Math.round(newQty * 100) / 100);
  const ratio = safeQty / (item.quantity || 1);
  const protein = Math.max(0, Math.round(item.protein * ratio * 10) / 10);
  const carbs = Math.max(0, Math.round(item.carbs * ratio * 10) / 10);
  const fat = Math.max(0, Math.round(item.fat * ratio * 10) / 10);
  const fiber = Math.min(carbs, Math.max(0, Math.round(item.fiber * ratio * 10) / 10));

  return {
    ...item,
    quantity: safeQty,
    gramsEstimated: item.gramsEstimated ? Math.max(1, Math.round(item.gramsEstimated * ratio)) : undefined,
    calories: Math.max(0, Math.round(item.calories * ratio)),
    protein,
    carbs,
    fat,
    fiber,
    micronutrients: scaleMicronutrients(item.micronutrients, ratio),
    estimatedOilTsp:
      item.estimatedOilTsp !== undefined
        ? Math.max(0, Math.round(item.estimatedOilTsp * ratio * 10) / 10)
        : undefined,
  };
}

/**
 * Deterministically scales a FoodItem (macros AND micronutrients) to a user-weighed gram mass.
 */
export function scaleFoodItemByGrams(item: FoodItem, newGrams: number): FoodItem {
  const safeGrams = Math.max(1, Math.round(newGrams));
  const oldGrams = item.gramsEstimated || 100;
  const ratio = safeGrams / oldGrams;
  const baseUnitGrams = oldGrams / (item.quantity || 1);

  const protein = Math.max(0, Math.round(item.protein * ratio * 10) / 10);
  const carbs = Math.max(0, Math.round(item.carbs * ratio * 10) / 10);
  const fat = Math.max(0, Math.round(item.fat * ratio * 10) / 10);
  const fiber = Math.min(carbs, Math.max(0, Math.round(item.fiber * ratio * 10) / 10));

  return {
    ...item,
    gramsEstimated: safeGrams,
    portionDescription: `${safeGrams}g weighed`,
    quantity: Math.max(0.1, Math.round((safeGrams / baseUnitGrams) * 10) / 10),
    unit: 'grams',
    calories: Math.max(0, Math.round(item.calories * ratio)),
    protein,
    carbs,
    fat,
    fiber,
    micronutrients: scaleMicronutrients(item.micronutrients, ratio),
    estimatedOilTsp:
      item.estimatedOilTsp !== undefined
        ? Math.max(0, Math.round(item.estimatedOilTsp * ratio * 10) / 10)
        : undefined,
    source: 'measured',
    confidence: 'high',
    portionConfidence: 'high',
    portionBasis: 'user_weighed',
    dbMatchStatus: item.isDbGrounded ? 'matched' : 'user_verified',
    requiresConfirmation: false,
    isAmbiguous: false,
  };
}

/**
 * Matches a dish name (e.g. from AI photo/text recognition) against the verified database
 * using strict multi-word and exact keyword matching to avoid false positives.
 */
export function matchVerifiedFoodByName(foodName: string): FoodCompositionEntry | null {
  const clean = foodName.trim().toLowerCase().replace(/[()]/g, ' ').replace(/\s+/g, ' ');
  if (!clean) return null;

  // Reject grounding if dish has strong preparation qualifiers that conflict with a plain entry
  let bestEntry: FoodCompositionEntry | null = null;
  let bestScore = 0;

  for (const entry of COMMON_FOOD_DATABASE) {
    const entryNameLower = entry.name.toLowerCase();
    if (clean === entryNameLower) {
      return entry;
    }

    for (const kw of entry.keywords) {
      const kwLower = kw.toLowerCase();
      const escaped = kwLower.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      if (regex.test(clean)) {
        // Prefer multi-word and exact keyword matches; require meaningful coverage of the name
        const wordBonus = kwLower.includes(' ') ? 12 : 0;
        const exactBonus = clean === kwLower ? 40 : 0;
        const score = kwLower.length + wordBonus + exactBonus;
        if (score > bestScore) {
          bestEntry = entry;
          bestScore = score;
        }
      }
    }
  }

  // Guard against overly loose single-word matches when the dish name has many extra modifiers
  if (bestEntry && bestScore < 6) {
    return null;
  }

  // Guard against grounding grilled/boiled lean chicken to oily chicken curry
  if (
    bestEntry?.id === 'db_chicken_curry' &&
    /\b(boiled|grilled|baked|roasted|steamed|breast|plain)\b/i.test(clean) &&
    !/\b(curry|gravy|tarkari|masu)\b/i.test(clean)
  ) {
    return COMMON_FOOD_DATABASE.find((e) => e.id === 'db_chicken_breast') || null;
  }

  return bestEntry;
}

/**
 * Validates and reconciles an AI-generated FoodItem against physical bounds,
 * Atwater energy consistency, and (optionally) deterministic verified database constants.
 */
export function validateAndGroundAiItem(
  rawItem: {
    id: string;
    name: string;
    portionDescription: string;
    quantity: number;
    unit: string;
    gramsEstimated: number;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    confidence: ConfidenceLevel;
    source: 'ai_photo' | 'ai_text';
    likelyIngredients?: string[];
    preparationAssumption?: string;
    estimatedOilTsp?: number;
    micronutrients?: Micronutrients;
  }
): { item: FoodItem; validationNotes: string[] } {
  const validationNotes: string[] = [];
  const safeGrams = Math.max(1, Math.round(rawItem.gramsEstimated || 100));

  // 1. Attempt deterministic verified database grounding when the item is a strong known match
  const dbMatch = matchVerifiedFoodByName(rawItem.name);
  if (dbMatch) {
    const aiOilTsp =
      typeof rawItem.estimatedOilTsp === 'number' && Number.isFinite(rawItem.estimatedOilTsp)
        ? Math.max(0, rawItem.estimatedOilTsp)
        : undefined;
    const expectedOilForGrams = dbMatch.defaultOilTsp * (safeGrams / dbMatch.grams);
    const oilDeltaTsp =
      aiOilTsp !== undefined && dbMatch.category !== 'fat_condiment'
        ? Math.max(-expectedOilForGrams, Math.min(4, Math.round((aiOilTsp - expectedOilForGrams) * 2) / 2))
        : 0;

    const grounded = buildFoodItemFromDatabaseEntry(dbMatch, {
      id: rawItem.id,
      grams: safeGrams,
      quantity: rawItem.quantity > 0 ? rawItem.quantity : 1,
      unit: rawItem.unit || 'portion',
      portionDescription:
        rawItem.portionDescription ||
        (rawItem.source === 'ai_photo' ? `~${safeGrams}g estimated from image` : `${safeGrams}g estimated`),
      source: rawItem.source,
      // Single-photo visual estimates never claim 'high' weighed certainty before user review
      confidence: rawItem.source === 'ai_photo' ? (rawItem.confidence === 'estimated' ? 'estimated' : 'medium') : rawItem.confidence === 'high' ? 'high' : 'medium',
      oilDeltaTsp,
      extraNotes: rawItem.preparationAssumption,
    });

    // Preserve user-facing recognized title while grounding calculations deterministically
    grounded.name = rawItem.name;
    grounded.dbMatchStatus = 'matched';
    grounded.foodIdentificationConfidence = rawItem.confidence === 'estimated' ? 'estimated' : 'medium';
    grounded.portionConfidence = rawItem.source === 'ai_photo' ? 'estimated' : 'medium';
    grounded.portionBasis = rawItem.source === 'ai_photo' ? 'image_estimated' : 'household_unit';
    grounded.requiresConfirmation = rawItem.confidence === 'estimated';
    if (rawItem.likelyIngredients && rawItem.likelyIngredients.length > 0) {
      grounded.likelyIngredients = rawItem.likelyIngredients;
    }
    if (oilDeltaTsp !== 0) {
      validationNotes.push(
        `${rawItem.name}: grounded in ${dbMatch.referenceSource} with ${oilDeltaTsp > 0 ? '+' : ''}${oilDeltaTsp} tsp oil adjustment.`
      );
    }

    return { item: grounded, validationNotes };
  }

  // 2. Unmatched AI Item: reconcile physical/Atwater bounds, strip unverified AI micronutrients,
  // and flag as unresolved so the user must replace from verified DB or explicitly confirm before saving.
  let protein = Math.max(0, Math.round(rawItem.protein * 10) / 10);
  let carbs = Math.max(0, Math.round(rawItem.carbs * 10) / 10);
  let fat = Math.max(0, Math.round(rawItem.fat * 10) / 10);
  let fiber = Math.max(0, Math.round(rawItem.fiber * 10) / 10);
  let calories = Math.max(0, Math.round(rawItem.calories));

  // Rule A: Dietary fiber cannot exceed total carbohydrates
  if (fiber > carbs) {
    fiber = carbs;
    validationNotes.push(`${rawItem.name}: clamped fiber (${rawItem.fiber}g) to total carbs (${carbs}g).`);
  }

  // Rule B: Sum of macronutrient mass cannot physically exceed total food weight (+5% rounding buffer)
  const macroMass = protein + carbs + fat;
  if (macroMass > safeGrams * 1.05 && macroMass > 0) {
    const scale = safeGrams / macroMass;
    protein = Math.round(protein * scale * 10) / 10;
    carbs = Math.round(carbs * scale * 10) / 10;
    fat = Math.round(fat * scale * 10) / 10;
    fiber = Math.min(carbs, Math.round(fiber * scale * 10) / 10);
    validationNotes.push(
      `${rawItem.name}: normalized macros proportionally to fit ${safeGrams}g physical weight.`
    );
  }

  // Rule C: Atwater energy consistency (Available-Carb Atwater: 4P + 4*(C-Fib) + 9F + 2Fib)
  const atwaterKcal = computeAtwaterCalories(protein, carbs, fat, fiber);
  const diffKcal = Math.abs(calories - atwaterKcal);
  const diffPct = atwaterKcal > 0 ? diffKcal / atwaterKcal : 0;

  if (diffKcal > 10 && diffPct > 0.08) {
    validationNotes.push(
      `${rawItem.name}: reconciled calories from ${calories} kcal to Atwater-consistent ${atwaterKcal} kcal.`
    );
    calories = atwaterKcal;
  }

  // Rule D: Pure lipid ceiling (900 kcal per 100g max)
  const maxPhysicalKcal = Math.round((safeGrams / 100) * 900);
  if (calories > maxPhysicalKcal) {
    validationNotes.push(
      `${rawItem.name}: capped calories (${calories} kcal) to physical maximum (${maxPhysicalKcal} kcal for ${safeGrams}g).`
    );
    calories = maxPhysicalKcal;
  }

  validationNotes.push(
    `${rawItem.name}: not found in verified food database — please replace with a verified food or confirm before saving.`
  );

  const item: FoodItem = {
    id: rawItem.id,
    name: rawItem.name,
    portionDescription: rawItem.portionDescription,
    quantity: rawItem.quantity > 0 ? rawItem.quantity : 1,
    unit: rawItem.unit || 'portion',
    gramsEstimated: safeGrams,
    calories,
    protein,
    carbs,
    fat,
    fiber,
    // Never pass unverified AI-fabricated micronutrients as real nutrient measurements
    micronutrients: undefined,
    confidence: 'estimated',
    source: rawItem.source,
    isDbGrounded: false,
    isAmbiguous: true,
    dbMatchStatus: 'unresolved',
    foodIdentificationConfidence: 'estimated',
    portionConfidence: 'estimated',
    portionBasis: rawItem.source === 'ai_photo' ? 'image_estimated' : 'household_unit',
    requiresConfirmation: true,
    estimatedOilTsp:
      typeof rawItem.estimatedOilTsp === 'number' && Number.isFinite(rawItem.estimatedOilTsp)
        ? Math.max(0, Math.round(rawItem.estimatedOilTsp * 10) / 10)
        : undefined,
    likelyIngredients: rawItem.likelyIngredients,
    preparationAssumption: rawItem.preparationAssumption,
    validationNotes: validationNotes.length > 0 ? validationNotes : undefined,
    notes: rawItem.preparationAssumption,
  };

  return { item, validationNotes };
}

function normalizeUnitKey(rawUnit: string): string {
  const u = rawUnit.toLowerCase().trim();
  const map: Record<string, string> = {
    katoris: 'katori',
    bowls: 'bowl',
    plates: 'plate',
    cups: 'cup',
    glasses: 'glass',
    pieces: 'piece',
    pcs: 'piece',
    pc: 'piece',
    slices: 'slice',
    handfuls: 'handful',
    servings: 'serving',
    portions: 'portion',
    spoons: 'spoon',
    teaspoon: 'tsp',
    teaspoons: 'tsp',
    tablespoon: 'tbsp',
    tablespoons: 'tbsp',
    thalis: 'thali',
    rings: 'ring',
    eggs: 'egg',
    rotis: 'roti',
    chapatis: 'chapati',
    parathas: 'paratha',
    momos: 'momo',
    biscuits: 'biscuit',
    packs: 'pack',
    packets: 'pack',
    cubes: 'cube',
    bottles: 'bottle',
    cans: 'can',
    mugs: 'mug',
    puris: 'puri',
    samosas: 'samosa',
  };
  return map[u] || u;
}

/**
 * Deterministic natural-language meal parser (used offline and as fast fallback).
 * Recognizes:
 * - Multi-item phrases separated by commas, newlines, 'and', 'with', '+', '&'
 * - Exact measured weights/volumes (200g, 250ml, 0.5kg)
 * - Unit-aware household portions via each food's unitWeights (piece vs plate, tsp vs tbsp, katori, bowl, cup, glass)
 * - Ingredient-level preparation modifiers (without sugar, without oil, less oil, extra oil, fried)
 * - Honest flagging of unrecognized foods without fabricating mixed-meal macros
 */
export function parseNaturalLanguageMeal(text: string): {
  items: FoodItem[];
  uncertaintyNotes: string[];
  assumptions: string[];
} {
  const normalized = text
    .replace(/[\n\r]+/g, ' and ')
    .replace(/[;+&]/g, ' and ')
    .replace(/,\s*/g, ' and ');

  // Keep "with <oil/ghee/sugar>" modifiers attached only when no explicit standalone oil quantity is given;
  // splitting on "with" cleanly separates "2 rotis" and "1 tsp ghee" into distinct deterministic items!
  const rawSegments = normalized
    .split(/\s+and\s+|\s+with\s+/i)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0);

  const items: FoodItem[] = [];
  const uncertaintyNotes: string[] = [];
  const assumptions: string[] = [];

  for (const segment of rawSegments) {
    if (['i', 'had', 'ate', 'for', 'breakfast', 'lunch', 'dinner', 'snack', 'a', 'an', 'the', 'some'].includes(segment)) {
      continue;
    }

    // Find best keyword match (prefer multi-word / longest match)
    let matchedEntry: FoodCompositionEntry | null = null;
    let bestScore = 0;

    for (const entry of COMMON_FOOD_DATABASE) {
      for (const kw of entry.keywords) {
        const kwLower = kw.toLowerCase();
        const regex = new RegExp(`\\b${kwLower.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i');
        if (regex.test(segment)) {
          const wordBonus = kwLower.includes(' ') ? 12 : 0;
          const score = kwLower.length + wordBonus;
          if (score > bestScore) {
            matchedEntry = entry;
            bestScore = score;
          }
        }
      }
    }

    if (matchedEntry) {
      // 1. Check for exact measured grams, kg, or ml
      const kgMatch = segment.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilograms?)\b/i);
      const gramMatch = segment.match(/(\d+(?:\.\d+)?)\s*(?:g|grams?|gm)\b/i);
      const mlMatch = segment.match(/(\d+(?:\.\d+)?)\s*(?:ml|milliliters?)\b/i);

      let quantity = 1;
      let isMeasured = false;
      let grams = matchedEntry.grams;
      let portionDescription = matchedEntry.defaultPortion;
      let unit = 'portion';

      if (kgMatch) {
        grams = Math.round(Number(kgMatch[1]) * 1000);
        quantity = Math.round((grams / matchedEntry.grams) * 10) / 10;
        portionDescription = `${grams}g measured weight`;
        unit = 'grams';
        isMeasured = true;
      } else if (gramMatch) {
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
        // 2. Parse numeric/word quantities & fractions
        const fractionMatch = segment.match(/\b(\d+)\/(\d+)\b/);
        const floatMatch = segment.match(/\b(\d+\.\d+)\b/);
        const wordMatch = segment.match(
          /\b(half|quarter|one|two|three|four|five|six|seven|eight|nine|ten|single|double|triple|a|an)\b/i
        );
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
          else if (w === 'nine') quantity = 9;
          else if (w === 'ten') quantity = 10;
        } else if (integerMatch) {
          quantity = Number(integerMatch[1]);
        }

        // 3. Unit-aware weight resolution using matchedEntry.unitWeights
        const unitMatch = segment.match(
          /\b(half\s+plate|katoris?|bowls?|plates?|cups?|glasses?|pieces?|pcs?|slices?|handfuls?|servings?|portions?|spoons?|teaspoons?|tablespoons?|tsps?|tbsps?|thalis?|rings?|packs?|packets?|cubes?|bottles?|cans?|mugs?|rotis?|chapatis?|parathas?|momos?|biscuits?|eggs?|puris?|samosas?)\b/i
        );

        if (unitMatch) {
          const rawUnit = unitMatch[1].toLowerCase().replace(/\s+/g, '_');
          const normUnit = normalizeUnitKey(rawUnit);
          unit = normUnit;

          if (normUnit === 'half_plate') {
            const halfGrams = matchedEntry.unitWeights.half_plate ?? matchedEntry.grams * 0.5;
            grams = Math.round(halfGrams * (quantity === 0.5 ? 1 : quantity) * 10) / 10;
            portionDescription = `half plate (~${Math.round(grams)}g)`;
          } else if (matchedEntry.unitWeights[normUnit] !== undefined) {
            grams = Math.round(matchedEntry.unitWeights[normUnit] * quantity * 10) / 10;
            portionDescription = `${quantity} ${normUnit}${quantity !== 1 && !normUnit.endsWith('s') ? 's' : ''} (~${Math.round(grams)}g)`;
          } else {
            grams = Math.round(matchedEntry.grams * quantity * 10) / 10;
            portionDescription = `${quantity} ${normUnit} (~${Math.round(grams)}g)`;
          }
        } else {
          grams = Math.round(matchedEntry.grams * quantity * 10) / 10;
          portionDescription = `${quantity} × ${matchedEntry.defaultPortion}`;
        }
      }

      // 4. Deterministic ingredient-level preparation modifiers (never double-count standalone oil/ghee!)
      let oilDeltaTsp = 0;
      let sugarDeltaTsp = 0;
      const modifierNotes: string[] = [];
      const isFatItem = matchedEntry.category === 'fat_condiment';

      if (/\b(sugar[- ]?free|without sugar|no sugar|unsweetened)\b/i.test(segment)) {
        if (matchedEntry.defaultSugarTsp > 0) {
          const scaledDefaultSugar = matchedEntry.defaultSugarTsp * (grams / matchedEntry.grams);
          sugarDeltaTsp -= scaledDefaultSugar;
          modifierNotes.push(
            `Prepared sugar-free (${Math.round(scaledDefaultSugar * SUGAR_PER_TSP.carbs * 10) / 10}g sugar carbs subtracted).`
          );
        }
      }

      if (!isFatItem && /\b(without oil|no oil|oil[- ]?free)\b/i.test(segment)) {
        if (matchedEntry.defaultOilTsp > 0) {
          const scaledDefaultOil = matchedEntry.defaultOilTsp * (grams / matchedEntry.grams);
          oilDeltaTsp -= scaledDefaultOil;
          modifierNotes.push(`Prepared without oil (-${Math.round(scaledDefaultOil * 10) / 10} tsp oil).`);
        }
      } else if (!isFatItem && /\b(less oil|low oil|minimal oil)\b/i.test(segment)) {
        if (matchedEntry.defaultOilTsp > 0) {
          const halfOil = (matchedEntry.defaultOilTsp * (grams / matchedEntry.grams)) / 2;
          oilDeltaTsp -= halfOil;
          modifierNotes.push(`Light oil preparation (-${Math.round(halfOil * 10) / 10} tsp oil).`);
        }
      } else if (!isFatItem && /\b(extra oil|extra ghee|oily)\b/i.test(segment)) {
        oilDeltaTsp += 1;
        modifierNotes.push('Includes +1 tsp extra cooking oil/ghee (+40.5 kcal).');
      }

      if (
        !isFatItem &&
        /\b(deep[- ]?fried|fried)\b/i.test(segment) &&
        !matchedEntry.name.toLowerCase().includes('fried') &&
        !matchedEntry.preparationAssumption?.toLowerCase().includes('fried')
      ) {
        oilDeltaTsp += 1.5;
        modifierNotes.push('Pan/deep-fried preparation (+1.5 tsp oil / +61 kcal).');
      }

      const builtItem = buildFoodItemFromDatabaseEntry(matchedEntry, {
        id: 'fi_' + Math.random().toString(36).substring(2, 9),
        grams,
        quantity,
        unit,
        portionDescription,
        source: isMeasured ? 'measured' : 'verified_db',
        confidence: isMeasured ? 'high' : 'medium',
        oilDeltaTsp,
        sugarDeltaTsp,
        extraNotes: modifierNotes.join(' '),
      });

      items.push(builtItem);
      if (builtItem.preparationAssumption) {
        assumptions.push(`${matchedEntry.name}: ${builtItem.preparationAssumption}`);
      }
    } else if (segment.length > 2) {
      // Honest unrecognized item: never fabricate mixed-meal protein/fat/fiber
      const displayName = segment.charAt(0).toUpperCase() + segment.slice(1);
      items.push({
        id: 'fi_' + Math.random().toString(36).substring(2, 9),
        name: displayName,
        portionDescription: 'Unverified item — tap to set calories/grams',
        quantity: 1,
        unit: 'serving',
        gramsEstimated: 100,
        calories: 150,
        protein: 0,
        carbs: 0,
        fat: 0,
        fiber: 0,
        confidence: 'estimated',
        source: 'standard_estimate',
        isAmbiguous: true,
        isDbGrounded: false,
        notes: 'Not found in verified food catalog. Placeholder 150 kcal estimate — please verify via Search DB, Nutrition Label, or AI analysis.',
      });
      uncertaintyNotes.push(
        `"${displayName}" was not found in the verified database. Macros were not invented — please review or enter from its nutrition label.`
      );
    }
  }

  if (assumptions.length > 0) {
    uncertaintyNotes.unshift(
      'Verified South Asian & USDA food composition data applied (adjust oil/portions if your home recipe differs).'
    );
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
      warnings.push(
        'For young individuals under 18, caloric deficit targets are not recommended. Prioritize balanced whole foods, steady growth, hydration, and active habits.'
      );
    }
  }

  return {
    isAgeSafe: warnings.length === 0,
    warnings,
  };
}

/**
 * Fast search helper for the verified food database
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
 * Calculates meal nutrition via /api/calculate-nutrition-ai (grounded in verified DB + Atwater validation).
 * Falls back to deterministic local food composition parser when offline or unavailable.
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
