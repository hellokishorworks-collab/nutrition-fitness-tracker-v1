import React from 'react';
import { PWAInstallButton } from './PWAInstallButton';
import { Plus, User, Sparkles } from 'lucide-react';

interface TopBarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onOpenAddFood: () => void;
  isAuthenticated: boolean;
  onToggleAuth: () => void;
  userName?: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentTab,
  onSelectTab,
  onOpenAddFood,
  isAuthenticated,
  onToggleAuth,
  userName = 'Prashant',
}) => {
  return (
    <header className="sticky top-0 z-30 w-full bg-white border-b border-[#EAEAE7] px-4 md:px-6 py-2.5 transition-colors">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
        {/* Zone 1: Brand & Personalized Greeting */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => onSelectTab('today')}
            className="flex items-center gap-2 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19B58A] rounded-xl"
            aria-label="Go to Today"
          >
            <div className="w-8 h-8 rounded-lg bg-[#E4F6EF] flex items-center justify-center text-[#19B58A] font-bold text-sm select-none">
              आ
            </div>
            <div>
              <span className="text-sm md:text-base font-semibold tracking-tight text-[#171717] group-hover:text-[#19B58A] transition leading-tight block">
                Aahar &amp; Vyayam
              </span>
              <span className="text-[11px] text-[#777777] leading-none hidden sm:block">
                Namaste, {userName}
              </span>
            </div>
          </button>
        </div>

        {/* Zone 2: Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-5 text-xs lg:text-sm font-medium text-[#777777]">
          <button
            onClick={() => onSelectTab('today')}
            className={`whitespace-nowrap transition py-1 hover:text-[#171717] ${
              currentTab === 'today' ? 'text-[#19B58A] border-b-2 border-[#19B58A] font-semibold' : ''
            }`}
          >
            Today
          </button>
          <button
            onClick={() => onSelectTab('diary')}
            className={`whitespace-nowrap transition py-1 hover:text-[#171717] ${
              currentTab === 'diary' ? 'text-[#19B58A] border-b-2 border-[#19B58A] font-semibold' : ''
            }`}
          >
            Diary
          </button>
          <button
            onClick={() => onSelectTab('water_activity')}
            className={`whitespace-nowrap transition py-1 hover:text-[#171717] ${
              currentTab === 'water_activity' ? 'text-[#19B58A] border-b-2 border-[#19B58A] font-semibold' : ''
            }`}
          >
            Activity &amp; Hydration
          </button>
          <button
            onClick={() => onSelectTab('reports')}
            className={`whitespace-nowrap transition py-1 hover:text-[#171717] ${
              currentTab === 'reports' ? 'text-[#19B58A] border-b-2 border-[#19B58A] font-semibold' : ''
            }`}
          >
            Reports
          </button>
          <button
            onClick={() => onSelectTab('saved_meals')}
            className={`whitespace-nowrap transition py-1 hover:text-[#171717] ${
              currentTab === 'saved_meals' ? 'text-[#19B58A] border-b-2 border-[#19B58A] font-semibold' : ''
            }`}
          >
            Saved Meals
          </button>
        </nav>

        {/* Zone 3: Actions & Utilities */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="topbar" />

          {/* Compact Add Food Action */}
          <button
            onClick={onOpenAddFood}
            aria-label="Log Food or Meal"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#19B58A] hover:bg-[#159a75] rounded-xl active:scale-95 transition shadow-sm min-h-[40px] focus-visible:ring-2 focus-visible:ring-[#19B58A] focus-visible:outline-none cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="font-semibold">Log Food</span>
          </button>

          {/* Profile / Account Action */}
          <button
            onClick={onToggleAuth}
            aria-label={isAuthenticated ? `Profile settings (${userName})` : 'Sign in with Google'}
            className="flex items-center justify-center w-10 h-10 rounded-xl border border-[#EAEAE7] bg-[#F5F5F3] hover:bg-[#EAEAE7] text-[#171717] transition cursor-pointer focus-visible:ring-2 focus-visible:ring-[#19B58A] focus-visible:outline-none"
            title={isAuthenticated ? `Profile: ${userName}` : 'Sign In'}
          >
            <User className="w-4 h-4 text-[#777777]" />
          </button>
        </div>
      </div>
    </header>
  );
};
