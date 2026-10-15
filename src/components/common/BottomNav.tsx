import React from 'react';
import { LayoutDashboard, BookOpen, Plus, Activity, Settings } from 'lucide-react';

interface BottomNavProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onOpenAddFood: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onSelectTab,
  onOpenAddFood,
}) => {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EAEAE7] px-2 pb-[env(safe-area-inset-bottom,6px)] shadow-[0_-2px_10px_rgba(0,0,0,0.03)]">
      <div className="grid grid-cols-5 items-center h-16 max-w-md mx-auto relative">
        {/* Tab 1: Today */}
        <button
          onClick={() => onSelectTab('today')}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] transition cursor-pointer ${
            currentTab === 'today' ? 'text-[#19B58A] font-semibold' : 'text-[#777777] hover:text-[#171717]'
          }`}
          aria-label="Today Dashboard"
        >
          <LayoutDashboard className="w-5 h-5 stroke-[1.8]" />
          <span className="text-[10px] tracking-tight mt-1 leading-none">Today</span>
        </button>

        {/* Tab 2: Food Diary */}
        <button
          onClick={() => onSelectTab('diary')}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] transition cursor-pointer ${
            currentTab === 'diary' ? 'text-[#19B58A] font-semibold' : 'text-[#777777] hover:text-[#171717]'
          }`}
          aria-label="Food Diary History"
        >
          <BookOpen className="w-5 h-5 stroke-[1.8]" />
          <span className="text-[10px] tracking-tight mt-1 leading-none">Diary</span>
        </button>

        {/* Tab 3: Central Add Action */}
        <div className="flex items-center justify-center">
          <button
            onClick={onOpenAddFood}
            className="flex items-center justify-center w-12 h-12 rounded-full bg-[#19B58A] hover:bg-[#159a75] text-white shadow-md shadow-[#19B58A]/30 active:scale-95 transition cursor-pointer"
            aria-label="Log Meal or Photo"
          >
            <Plus className="w-6 h-6 stroke-[2.4]" />
          </button>
        </div>

        {/* Tab 4: Activity */}
        <button
          onClick={() => onSelectTab('water_activity')}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] transition cursor-pointer ${
            currentTab === 'water_activity' ? 'text-[#19B58A] font-semibold' : 'text-[#777777] hover:text-[#171717]'
          }`}
          aria-label="Activity and Hydration"
        >
          <Activity className="w-5 h-5 stroke-[1.8]" />
          <span className="text-[10px] tracking-tight mt-1 leading-none">Activity</span>
        </button>

        {/* Tab 5: Settings */}
        <button
          onClick={() => onSelectTab('settings')}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] transition cursor-pointer ${
            currentTab === 'settings' ? 'text-[#19B58A] font-semibold' : 'text-[#777777] hover:text-[#171717]'
          }`}
          aria-label="Settings and Privacy"
        >
          <Settings className="w-5 h-5 stroke-[1.8]" />
          <span className="text-[10px] tracking-tight mt-1 leading-none">Settings</span>
        </button>
      </div>
    </nav>
  );
};
