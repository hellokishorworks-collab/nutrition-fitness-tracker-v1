import React from 'react';
import { Home, BookOpen, ScanLine, BarChart3, Settings } from 'lucide-react';
import type { AppTab } from '../../utils/navigation';

interface BottomNavProps {
  currentTab: string;
  onSelectTab: (tab: AppTab) => void;
  onOpenLogFood: () => void;
}

/**
 * Fixed mobile bottom navigation inspired by the warm botanical reference:
 * Today · Diary · [Raised Central Log Food Orb] · Insights · Account
 */
export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onSelectTab,
  onOpenLogFood,
}) => {
  const isToday = currentTab === 'today';
  const isDiary = currentTab === 'diary' || currentTab === 'saved_meals';
  const isInsights = currentTab === 'reports' || currentTab === 'daily_report';
  const isAccount = currentTab === 'settings' || currentTab === 'profile_setup';

  const navItemClass = (active: boolean) =>
    `relative flex-1 flex flex-col items-center justify-center gap-1 pt-2 pb-1.5 px-1 rounded-xl transition cursor-pointer min-h-[52px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
      active ? 'text-accent-text font-semibold' : 'text-ink-muted hover:text-ink'
    }`;

  return (
    <nav
      aria-label="Mobile"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 kio-floating-nav pb-[max(0.45rem,env(safe-area-inset-bottom))]"
    >
      <div className="max-w-lg mx-auto px-2 grid grid-cols-5 items-end">
        {/* 1. Today */}
        <button
          type="button"
          onClick={() => onSelectTab('today')}
          aria-current={isToday ? 'page' : undefined}
          className={navItemClass(isToday)}
        >
          <Home className={`w-5 h-5 ${isToday ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
          <span className="text-[11px] leading-none">Today</span>
          {isToday && (
            <span
              className="w-7 h-0.5 rounded-full bg-accent mt-0.5"
              aria-hidden="true"
            />
          )}
        </button>

        {/* 2. Diary */}
        <button
          type="button"
          onClick={() => onSelectTab('diary')}
          aria-current={isDiary ? 'page' : undefined}
          className={navItemClass(isDiary)}
        >
          <BookOpen className={`w-5 h-5 ${isDiary ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
          <span className="text-[11px] leading-none">Diary</span>
          {isDiary && (
            <span
              className="w-7 h-0.5 rounded-full bg-accent mt-0.5"
              aria-hidden="true"
            />
          )}
        </button>

        {/* 3. Raised Central Log Food Orb */}
        <div className="flex flex-col items-center justify-end pb-1">
          <button
            type="button"
            onClick={onOpenLogFood}
            aria-label="Log Food"
            className="flex flex-col items-center group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-full"
          >
            <span className="-mt-6 w-14 h-14 rounded-full kio-cta-primary flex items-center justify-center ring-4 ring-card group-active:scale-95 transition">
              <ScanLine className="w-6 h-6 stroke-[2.2] text-white" />
            </span>
            <span className="text-[11px] font-semibold text-ink mt-1 leading-none">
              Log Food
            </span>
          </button>
        </div>

        {/* 4. Insights */}
        <button
          type="button"
          onClick={() => onSelectTab('reports')}
          aria-current={isInsights ? 'page' : undefined}
          className={navItemClass(isInsights)}
        >
          <BarChart3 className={`w-5 h-5 ${isInsights ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
          <span className="text-[11px] leading-none">Insights</span>
          {isInsights && (
            <span
              className="w-7 h-0.5 rounded-full bg-accent mt-0.5"
              aria-hidden="true"
            />
          )}
        </button>

        {/* 5. Account */}
        <button
          type="button"
          onClick={() => onSelectTab('settings')}
          aria-current={isAccount ? 'page' : undefined}
          className={navItemClass(isAccount)}
        >
          <Settings className={`w-5 h-5 ${isAccount ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
          <span className="text-[11px] leading-none">Account</span>
          {isAccount && (
            <span
              className="w-7 h-0.5 rounded-full bg-accent mt-0.5"
              aria-hidden="true"
            />
          )}
        </button>
      </div>
    </nav>
  );
};
