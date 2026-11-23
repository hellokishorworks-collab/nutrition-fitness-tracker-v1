import { describe, it, expect } from 'vitest';
import {
  resolveTheme,
  computeTwoStateToggleNext,
  getStoredThemePreference,
  THEME_STORAGE_KEY,
} from '../utils/theme';

describe('Color scheme theme utilities', () => {
  it('resolves explicit overrides independently of system scheme', () => {
    expect(resolveTheme('light', 'dark')).toBe('light');
    expect(resolveTheme('dark', 'light')).toBe('dark');
  });

  it('follows system color scheme when preference is system', () => {
    expect(resolveTheme('system', 'light')).toBe('light');
    expect(resolveTheme('system', 'dark')).toBe('dark');
  });

  it('computes two-state comfort toggle cleanly and reverts to system when matching OS', () => {
    // OS is light: system -> dark -> system
    expect(computeTwoStateToggleNext('system', 'light')).toBe('dark');
    expect(computeTwoStateToggleNext('dark', 'light')).toBe('system');
    // OS is dark: system -> light -> system
    expect(computeTwoStateToggleNext('system', 'dark')).toBe('light');
    expect(computeTwoStateToggleNext('light', 'dark')).toBe('system');
    // Pinned dark while OS later became dark -> clicking switches to light
    expect(computeTwoStateToggleNext('dark', 'dark')).toBe('light');
  });

  it('safely defaults to system when running outside browser DOM', () => {
    expect(THEME_STORAGE_KEY).toBe('color-scheme');
    expect(getStoredThemePreference()).toBe('system');
  });
});
