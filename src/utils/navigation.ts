/**
 * Lightweight hash-based navigation helpers so browser & mobile Back gestures
 * work seamlessly without adding a heavy client router dependency.
 */

export const VALID_APP_TABS = [
  'today',
  'diary',
  'add_food',
  'photo_review',
  'meal_review',
  'water_activity',
  'daily_report',
  'reports',
  'saved_meals',
  'settings',
  'profile_setup',
] as const;

export type AppTab = (typeof VALID_APP_TABS)[number];

/** Tabs that can be safely restored directly from a URL hash */
const DIRECT_RESTORABLE_TABS = new Set<AppTab>([
  'today',
  'diary',
  'add_food',
  'water_activity',
  'daily_report',
  'reports',
  'saved_meals',
  'settings',
  'profile_setup',
]);

const TAB_PAGE_TITLES: Record<AppTab, string> = {
  today: 'Today | Kio Health',
  diary: 'Food Diary | Kio Health',
  add_food: 'Log Food | Kio Health',
  photo_review: 'Scan Review | Kio Health',
  meal_review: 'Meal Details | Kio Health',
  water_activity: 'Hydration & Activity | Kio Health',
  daily_report: 'Daily Report | Kio Health',
  reports: 'Trends & BMI | Kio Health',
  saved_meals: 'Saved Meals | Kio Health',
  settings: 'Settings & Privacy | Kio Health',
  profile_setup: 'Profile Setup | Kio Health',
};

export function parseTabFromHash(hash: string): AppTab {
  const clean = hash.trim().replace(/^#\/?/, '').trim().toLowerCase() as AppTab;
  if (DIRECT_RESTORABLE_TABS.has(clean)) {
    return clean;
  }
  return 'today';
}

export function formatHashForTab(tab: AppTab): string {
  return `#${tab}`;
}

export function getPageTitleForTab(tab: string): string {
  return TAB_PAGE_TITLES[tab as AppTab] || 'Kio Health — Understand your habits. Improve your health.';
}
