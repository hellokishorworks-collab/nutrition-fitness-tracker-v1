import React from 'react';
import { PWAInstallButton } from './PWAInstallButton';
import { Plus, User, Sparkles, Camera } from 'lucide-react';

interface TopBarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onOpenAddFood: () => void;
  onOpenScanFood?: () => void;
  isAuthenticated: boolean;
  onToggleAuth: () => void;
  userName?: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentTab,
  onSelectTab,
  onOpenAddFood,
  onOpenScanFood,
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
            className="flex items-center gap-2 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8062] rounded-xl"
            aria-label="Go to Today"
          >
            <div className="w-8 h-8 rounded-lg bg-[#0B8062] flex items-center justify-center text-white font-semibold text-base select-none shadow-xs">
              K
            </div>
            <div>
              <div className="flex items-baseline gap-1 leading-tight">
                <span className="text-sm md:text-base font-semibold tracking-tight text-[#171717]">
                  Kio
                </span>
                <span className="text-sm md:text-base font-normal tracking-tight text-[#6B6B6B]">
                  Health
                </span>
              </div>
              <span className="text-[11px] text-[#6B6B6B] leading-none hidden sm:block">
                Namaste, {userName}
              </span>
            </div>
          </button>
        </div>

        {/* Zone 2: Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-5 text-xs lg:text-sm font-medium text-[#6B6B6B]">
          <button
            onClick={() => onSelectTab('today')}
            className={`whitespace-nowrap transition py-1 hover:text-[#171717] ${
              currentTab === 'today' ? 'text-[#0B8062] border-b-2 border-[#0B8062] font-semibold' : ''
            }`}
          >
            Today
          </button>
          <button
            onClick={() => onSelectTab('diary')}
            className={`whitespace-nowrap transition py-1 hover:text-[#171717] ${
              currentTab === 'diary' ? 'text-[#0B8062] border-b-2 border-[#0B8062] font-semibold' : ''
            }`}
          >
            Diary
          </button>
          <button
            onClick={() => onSelectTab('water_activity')}
            className={`whitespace-nowrap transition py-1 hover:text-[#171717] ${
              currentTab === 'water_activity' ? 'text-[#0B8062] border-b-2 border-[#0B8062] font-semibold' : ''
            }`}
          >
            Activity &amp; Hydration
          </button>
          <button
            onClick={() => onSelectTab('reports')}
            className={`whitespace-nowrap transition py-1 hover:text-[#171717] ${
              currentTab === 'reports' ? 'text-[#0B8062] border-b-2 border-[#0B8062] font-semibold' : ''
            }`}
          >
            Reports
          </button>
          <button
            onClick={() => onSelectTab('saved_meals')}
            className={`whitespace-nowrap transition py-1 hover:text-[#171717] ${
              currentTab === 'saved_meals' ? 'text-[#0B8062] border-b-2 border-[#0B8062] font-semibold' : ''
            }`}
          >
            Saved Meals
          </button>
        </nav>

        {/* Zone 3: Actions & Utilities */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="topbar" />

          {/* Primary Scan Food Button */}
          <button
            onClick={onOpenScanFood || onOpenAddFood}
            aria-label="Scan food with camera"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B8062] hover:bg-[#096e54] rounded-xl active:scale-95 transition shadow-xs min-h-[40px] focus-visible:ring-2 focus-visible:ring-[#0B8062] focus-visible:outline-none cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>Scan Food</span>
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
