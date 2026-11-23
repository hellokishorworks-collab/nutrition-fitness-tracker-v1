/**
 * Color-scheme preference utility aligned with modern web standards:
 * - Three-state model: 'system' (no stored value), 'light', 'dark'
 * - Syncs <meta name="color-scheme"> so CSS `color-scheme` and `light-dark()` adapt automatically
 * - Listens for cross-tab `storage` updates and live OS `prefers-color-scheme` changes
 *   without ever erasing an explicit user override.
 */

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'color-scheme';

export function getStoredThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Storage may be blocked in restricted browser contexts
  }
  return 'system';
}

export function getSystemColorScheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function resolveTheme(
  preference: ThemePreference,
  systemScheme: ResolvedTheme
): ResolvedTheme {
  return preference === 'system' ? systemScheme : preference;
}

/**
 * Two-state quick comfort toggle (per modern web guidance):
 * Selects the opposite of the currently rendered scheme. If that target matches
 * the system default, removes the stored override so the site follows the OS again.
 */
export function computeTwoStateToggleNext(
  currentPreference: ThemePreference,
  systemScheme: ResolvedTheme
): ThemePreference {
  const rendered = resolveTheme(currentPreference, systemScheme);
  const target: ResolvedTheme = rendered === 'dark' ? 'light' : 'dark';
  return target === systemScheme ? 'system' : target;
}

export function applyThemePreference(preference: ThemePreference): void {
  if (typeof document === 'undefined') return;

  const metaContent = preference === 'system' ? 'light dark' : preference;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'color-scheme';
    document.head.appendChild(meta);
  }
  meta.content = metaContent;

  // Update theme-color for standalone PWA status bar harmony
  const resolved = resolveTheme(preference, getSystemColorScheme());
  const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])');
  if (themeColorMeta) {
    themeColorMeta.content = resolved === 'dark' ? '#0C1512' : '#FFFCFA';
  }

  try {
    if (preference === 'system') {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    // Still apply theme to page even if persistence is blocked
  }
}

export function subscribeToThemeChanges(
  onPreferenceChange: (pref: ThemePreference) => void,
  onSystemChange: (scheme: ResolvedTheme) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY || e.key === null) {
      const nextPref = getStoredThemePreference();
      applyThemePreference(nextPref);
      onPreferenceChange(nextPref);
    }
  };

  window.addEventListener('storage', handleStorage);

  let cleanupMedia: (() => void) | undefined;
  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMedia = (e: MediaQueryListEvent) => {
      onSystemChange(e.matches ? 'dark' : 'light');
      // Refresh status bar theme-color when following system
      const pref = getStoredThemePreference();
      if (pref === 'system') {
        const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])');
        if (themeColorMeta) {
          themeColorMeta.content = e.matches ? '#0C1512' : '#FFFCFA';
        }
      }
    };
    mq.addEventListener('change', handleMedia);
    cleanupMedia = () => mq.removeEventListener('change', handleMedia);
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    cleanupMedia?.();
  };
}
