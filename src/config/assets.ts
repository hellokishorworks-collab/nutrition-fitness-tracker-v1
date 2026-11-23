import breakfastOatsUrl from '../assets/images/meal-breakfast-oats.webp';
import lunchSaladUrl from '../assets/images/meal-lunch-salad.webp';
import dinnerDalBhatUrl from '../assets/images/meal-dinner-dal-bhat.webp';
import healthyTipVeggiesUrl from '../assets/images/healthy-tip-veggies.webp';
import freshVeggiesRowUrl from '../assets/images/fresh-veggies-row.webp';
import waterGlassChilledUrl from '../assets/images/water-glass-chilled.webp';
import dalBhatThaliUrl from '../assets/images/dal_bhat_thali_1791957181433.jpg';
import breakfastEggsUrl from '../assets/images/breakfast_eggs_chiya_1791957182360.jpg';
import type { MealType } from '../types';

export const VISUAL_ASSETS = {
  meals: {
    breakfast: breakfastOatsUrl,
    breakfastAlt: breakfastEggsUrl,
    lunch: lunchSaladUrl,
    dinner: dinnerDalBhatUrl,
    snack: healthyTipVeggiesUrl,
    dalBhatThali: dalBhatThaliUrl,
  },
  banners: {
    healthyTipVeggies: healthyTipVeggiesUrl,
    freshVeggiesRow: freshVeggiesRowUrl,
  },
  hydration: {
    waterGlass: waterGlassChilledUrl,
  },
} as const;

/**
 * Returns an illustrative category food photo for meals without a user-captured photo.
 * Always clearly distinguished in alt/UI metadata from user-uploaded meal photos.
 */
export function getIllustrativeMealPhoto(mealType: MealType, title?: string): string {
  const lower = (title || '').toLowerCase();
  if (lower.includes('egg') || lower.includes('chiya') || lower.includes('toast')) {
    return VISUAL_ASSETS.meals.breakfastAlt;
  }
  if (lower.includes('dal') || lower.includes('bhat') || lower.includes('thali') || lower.includes('rice')) {
    return VISUAL_ASSETS.meals.dinner;
  }
  if (lower.includes('salad') || lower.includes('chicken') || lower.includes('grill')) {
    return VISUAL_ASSETS.meals.lunch;
  }
  if (lower.includes('oat') || lower.includes('berr') || lower.includes('porridge')) {
    return VISUAL_ASSETS.meals.breakfast;
  }
  switch (mealType) {
    case 'breakfast':
      return VISUAL_ASSETS.meals.breakfast;
    case 'lunch':
      return VISUAL_ASSETS.meals.lunch;
    case 'dinner':
      return VISUAL_ASSETS.meals.dinner;
    case 'snack':
      return VISUAL_ASSETS.meals.breakfast;
  }
}
