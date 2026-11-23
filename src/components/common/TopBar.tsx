import React, { useEffect, useRef, useState } from 'react';
import { PWAInstallButton } from './PWAInstallButton';
import { KioLeafMark } from './BotanicalArt';
import { BRAND } from '../../config/brand';
import {
  Camera,
  Settings,
  User,
  Sun,
  Moon,
  Monitor,
  Droplets,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import type { AppTab } from '../../utils/navigation';
import {
  ThemePreference,
  ResolvedTheme,
  getStoredThemePreference,
  getSystemColorScheme,
  applyThemePreference,
  subscribeToThemeChanges,
} from '../../utils/theme';

interface TopBarProps {
  currentTab: string;
  onSelectTab: (tab: AppTab) => void;
  onOpenLogFood: () => void;
  onOpenActivityHydration: () => void;
  isAuthenticated: boolean;
  isDemoMode?: boolean;
  onSignOut: () => void;
  onSignIn?: () => void;
  userName?: string;
  userEmail?: string;
  userPhotoUrl?: string;
}

const PRIMARY_NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'diary', label: 'Diary' },
  { id: 'reports', label: 'Insights' },
];

export const TopBar: React.FC<TopBarProps> = ({
  currentTab,
  onSelectTab,
  onOpenLogFood,
  onOpenActivityHydration,
  isAuthenticated,
  isDemoMode = false,
  onSignOut,
  onSignIn,
  userName = 'Friend',
  userEmail,
  userPhotoUrl,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [themePref, setThemePref] = useState<ThemePreference>(() => getStoredThemePreference());
  const [systemScheme, setSystemScheme] = useState<ResolvedTheme>(() => getSystemColorScheme());
  const [avatarFailed, setAvatarFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return subscribeToThemeChanges(setThemePref, setSystemScheme);
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [userPhotoUrl]);

  // Close Account Menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleSelectTheme = (next: ThemePreference) => {
    setThemePref(next);
    applyThemePreference(next);
  };

  const navigateFromMenu = (action: () => void) => {
    setMenuOpen(false);
    action();
  };

  const initials = (userName || 'K').trim().charAt(0).toUpperCase();
  const isAccountArea = currentTab === 'settings' || currentTab === 'profile_setup';

  return (
    <header className="sticky top-0 z-30 w-full bg-app/90 backdrop-blur-md border-b border-line/70 px-4 md:px-6 py-2.5 transition-colors">
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
        {/* Zone 1: Botanical Kio Health Identity */}
        <button
          type="button"
          onClick={() => onSelectTab('today')}
          className="flex items-center gap-2 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-2xl shrink-0 pr-1"
          aria-label="Kio Health home"
        >
          <KioLeafMark size="md" />
          <div className="leading-tight">
            <span className="font-serif-display text-lg md:text-[19px] font-bold tracking-tight text-accent-text block leading-none">
              {BRAND.product}
            </span>
            <span className="text-[10.5px] font-medium text-ink-muted block mt-0.5 tracking-wide">
              {BRAND.tagline}
            </span>
          </div>
        </button>

        {/* Zone 2: Desktop Primary Navigation */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-1 p-1 rounded-full bg-card border border-line text-xs font-medium shadow-2xs"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const active =
              currentTab === item.id ||
              (item.id === 'diary' && currentTab === 'saved_meals') ||
              (item.id === 'reports' && currentTab === 'daily_report');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap px-4 py-1.5 rounded-full transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  active
                    ? 'bg-accent-soft text-accent-text font-semibold'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Desktop Log Food CTA + Profile Avatar Menu */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:block">
            <PWAInstallButton variant="topbar" />
          </div>

          <button
            type="button"
            onClick={onOpenLogFood}
            className="hidden md:inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-full kio-cta-primary min-h-[38px] focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:outline-none cursor-pointer"
          >
            <Camera className="w-4 h-4 stroke-[2.1]" />
            <span>Log Food</span>
          </button>

          {/* Profile Avatar & Dropdown Menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated && onSignIn) {
                  onSignIn();
                } else {
                  setMenuOpen((prev) => !prev);
                }
              }}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={`Account menu (${userName})`}
              className={`flex items-center gap-1.5 h-10 pl-1 pr-2 rounded-full border transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                menuOpen || isAccountArea
                  ? 'border-accent bg-accent-soft text-accent-text'
                  : 'border-line bg-card hover:bg-subtle text-ink shadow-2xs'
              }`}
            >
              {userPhotoUrl && !avatarFailed ? (
                <img
                  src={userPhotoUrl}
                  alt={userName}
                  onError={() => setAvatarFailed(true)}
                  className="w-8 h-8 rounded-full object-cover border border-line"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#079E7D] to-[#075E4D] text-white text-xs font-bold flex items-center justify-center select-none">
                  {initials}
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 text-ink-muted transition-transform ${
                  menuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Account and preferences"
                className="absolute right-0 mt-2 w-64 rounded-2xl bg-card border border-line shadow-xl p-2 z-50 animate-fade-in"
              >
                {/* Identity Header */}
                <div className="px-3 py-2.5 border-b border-line mb-1.5">
                  <p className="text-xs font-bold text-ink truncate">{userName}</p>
                  <p className="text-[11px] text-ink-muted truncate">
                    {isDemoMode ? 'Demonstration Mode (Local)' : userEmail || 'Private Account'}
                  </p>
                </div>

                {/* Group 1: Account & Utility Destinations */}
                <div className="space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromMenu(onOpenActivityHydration)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-ink hover:bg-subtle transition cursor-pointer text-left"
                  >
                    <Droplets className="w-4 h-4 text-accent-text stroke-[1.85]" />
                    <span>Hydration &amp; Activity</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromMenu(() => onSelectTab('profile_setup'))}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-ink hover:bg-subtle transition cursor-pointer text-left"
                  >
                    <User className="w-4 h-4 text-ink-muted stroke-[1.85]" />
                    <span>Profile &amp; Units</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromMenu(() => onSelectTab('settings'))}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-ink hover:bg-subtle transition cursor-pointer text-left"
                  >
                    <Settings className="w-4 h-4 text-ink-muted stroke-[1.85]" />
                    <span>Settings, Targets &amp; Privacy</span>
                  </button>
                </div>

                {/* Group 2: 3-state Appearance Switch */}
                <div className="my-2 px-2 py-2 border-y border-line">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted block mb-1.5 px-1">
                    Theme ({themePref === 'system' ? `Auto · ${systemScheme}` : themePref})
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-subtle">
                    {[
                      { id: 'system' as ThemePreference, label: 'Auto', icon: Monitor },
                      { id: 'light' as ThemePreference, label: 'Light', icon: Sun },
                      { id: 'dark' as ThemePreference, label: 'Dark', icon: Moon },
                    ].map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSelectTheme(id)}
                        className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                          themePref === id
                            ? 'bg-card text-ink shadow-xs'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        <Icon className="w-3 h-3 stroke-[1.85]" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Group 3: Sign Out */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => navigateFromMenu(onSignOut)}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-ink-muted hover:text-danger-text hover:bg-danger-soft transition cursor-pointer text-left"
                >
                  <LogOut className="w-4 h-4 stroke-[1.85]" />
                  <span>{isDemoMode ? 'Exit Demo Mode' : 'Sign Out'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
