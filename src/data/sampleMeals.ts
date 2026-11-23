import dalBhatPhotoUrl from '../assets/images/dal_bhat_thali_1791957181433.jpg';
import breakfastEggsPhotoUrl from '../assets/images/breakfast_eggs_chiya_1791957182360.jpg';
import type { FoodItem, MealType } from '../types';
import { COMMON_FOOD_DATABASE, buildFoodItemFromDatabaseEntry } from '../utils/nutritionCalculations';

export interface SampleMealAsset {
  id: 'dal_bhat' | 'eggs_chiya';
  title: string;
  subtitle: string;
  mealType: MealType;
  previewUrl: string;
  serverPath: string;
}

export const SAMPLE_MEAL_PHOTOS: SampleMealAsset[] = [
  {
    id: 'dal_bhat',
    title: 'Nepali Dal Bhat Thali',
    subtitle: 'Rice, Yellow Dal, Aloo Saag & Achar',
    mealType: 'lunch',
    previewUrl: dalBhatPhotoUrl,
    serverPath: '/src/assets/images/dal_bhat_thali_1791957181433.jpg',
  },
  {
    id: 'eggs_chiya',
    title: 'Eggs, Toast & Milk Chiya',
    subtitle: '2 Boiled Eggs, Whole Wheat Toast & Tea',
    mealType: 'breakfast',
    previewUrl: breakfastEggsPhotoUrl,
    serverPath: '/src/assets/images/breakfast_eggs_chiya_1791957182360.jpg',
  },
];

/**
 * Resolves either a server sample path or a bundled Vite URL to the matching SampleMealAsset.
 */
export function findSampleMealAsset(src: string): SampleMealAsset | undefined {
  return SAMPLE_MEAL_PHOTOS.find(
    (s) => s.serverPath === src || s.previewUrl === src
  );
}

/**
 * Returns a reliable browser preview image URL (always uses Vite-bundled asset for built-in samples).
 */
export function resolvePreviewImageSrc(src: string): string {
  const match = findSampleMealAsset(src);
  return match ? match.previewUrl : src;
}

/**
 * Returns the API payload value for /api/analyze-food-photo (uses allowlisted path for built-in samples).
 */
export function resolveApiImagePayload(src: string): string {
  const match = findSampleMealAsset(src);
  return match ? match.serverPath : src;
}

/**
 * Builds a deterministic verified-DB demo breakdown for built-in sample meals
 * when live AI scanning is unavailable (e.g. offline or local dev without API key).
 */
export function buildSampleDemoBreakdown(sample: SampleMealAsset): {
  mealTitle: string;
  overallDescription: string;
  items: FoodItem[];
  oilAndSauceAssumptions: string[];
  uncertaintyNotes: string[];
} {
  const byId = (id: string) => COMMON_FOOD_DATABASE.find((f) => f.id === id);

  if (sample.id === 'eggs_chiya') {
    const entries = [
      { entry: byId('db_egg_boiled'), qty: 2 },
      { entry: byId('db_bread'), qty: 2 },
      { entry: byId('db_chiya_milk'), qty: 1 },
    ];
    const items = entries
      .filter((x): x is { entry: NonNullable<typeof x.entry>; qty: number } => Boolean(x.entry))
      .map((x, idx) =>
        buildFoodItemFromDatabaseEntry(x.entry, {
          id: `demo_sample_${idx}_${Date.now().toString(36)}`,
          grams: x.entry.grams * x.qty,
          quantity: x.qty,
          unit: x.entry.defaultPortion,
          source: 'verified_db',
          confidence: 'medium',
        })
      );

    return {
      mealTitle: 'Morning Eggs, Toast & Chiya',
      overallDescription: 'Local verified-database demo estimate for the sample breakfast photo.',
      items,
      oilAndSauceAssumptions: ['Boiled eggs assume no added cooking oil; milk chiya includes standard 1 tsp sugar.'],
      uncertaintyNotes: ['Loaded from local verified database in demo mode. Adjust portions or sugar as needed.'],
    };
  }

  // Default: Nepali Dal Bhat Thali
  const entries = [
    { entry: byId('db_rice'), qty: 1.5 },
    { entry: byId('db_dal_yellow'), qty: 1 },
    { entry: byId('db_aloo_tarkari'), qty: 1 },
    { entry: byId('db_saag'), qty: 1 },
    { entry: byId('db_achar_tomato'), qty: 1 },
  ];
  const items = entries
    .filter((x): x is { entry: NonNullable<typeof x.entry>; qty: number } => Boolean(x.entry))
    .map((x, idx) =>
      buildFoodItemFromDatabaseEntry(x.entry, {
        id: `demo_sample_${idx}_${Date.now().toString(36)}`,
        grams: Math.round(x.entry.grams * x.qty),
        quantity: x.qty,
        unit: x.entry.defaultPortion,
        source: 'verified_db',
        confidence: 'medium',
      })
    );

  return {
    mealTitle: 'Nepali Dal Bhat Tarkari Thali',
    overallDescription: 'Local verified-database demo estimate for the sample Dal Bhat photo.',
    items,
    oilAndSauceAssumptions: ['Includes standard home-cooked tempering oil in dal, tarkari, and saag (~2 tsp total).'],
    uncertaintyNotes: ['Loaded from local verified database in demo mode. Adjust serving counts or oil below as needed.'],
  };
}
