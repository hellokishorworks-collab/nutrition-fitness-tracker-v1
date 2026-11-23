import { describe, it, expect } from 'vitest';
import {
  VALID_APP_TABS,
  parseTabFromHash,
  formatHashForTab,
  getPageTitleForTab,
} from '../utils/navigation';

describe('Hash-based navigation helpers', () => {
  it('parses all direct-restorable tab hashes cleanly', () => {
    expect(parseTabFromHash('#today')).toBe('today');
    expect(parseTabFromHash('#diary')).toBe('diary');
    expect(parseTabFromHash('#/diary')).toBe('diary');
    expect(parseTabFromHash('#saved_meals')).toBe('saved_meals');
    expect(parseTabFromHash('#settings')).toBe('settings');
    expect(parseTabFromHash('#profile_setup')).toBe('profile_setup');
    expect(parseTabFromHash('#water_activity')).toBe('water_activity');
    expect(parseTabFromHash('#reports')).toBe('reports');
    expect(parseTabFromHash('#daily_report')).toBe('daily_report');
    expect(parseTabFromHash('#add_food')).toBe('add_food');
  });

  it('normalizes casing and whitespace in hashes', () => {
    expect(parseTabFromHash('  #SETTINGS  ')).toBe('settings');
    expect(parseTabFromHash('#/Saved_Meals')).toBe('saved_meals');
  });

  it('falls back safely to today for empty, unknown, or state-dependent review routes', () => {
    expect(parseTabFromHash('')).toBe('today');
    expect(parseTabFromHash('#')).toBe('today');
    expect(parseTabFromHash('#unknown_screen')).toBe('today');
    // Ephemeral routes requiring in-memory active photo/meal state must fall back safely on reload
    expect(parseTabFromHash('#photo_review')).toBe('today');
    expect(parseTabFromHash('#meal_review')).toBe('today');
  });

  it('formats tabs into canonical URL hashes', () => {
    expect(formatHashForTab('today')).toBe('#today');
    expect(formatHashForTab('saved_meals')).toBe('#saved_meals');
    expect(formatHashForTab('settings')).toBe('#settings');
  });

  it('returns distinct, descriptive SPA document titles for every valid tab', () => {
    const titles = VALID_APP_TABS.map((tab) => getPageTitleForTab(tab));
    for (const title of titles) {
      expect(title).toContain('Kio Health');
      expect(title.length).toBeGreaterThan(12);
    }
    expect(new Set(titles).size).toBe(VALID_APP_TABS.length);
  });

  it('returns default brand title for unknown tab values', () => {
    expect(getPageTitleForTab('nonexistent')).toContain('Kio Health');
  });
});
