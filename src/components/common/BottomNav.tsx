import React from 'react';
import { Home, Utensils, Scan, PieChart, Settings } from 'lucide-react';

interface BottomNavProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onOpenAddFood: () => void;
  onOpenScanFood?: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onSelectTab,
  onOpenAddFood,
  onOpenScanFood,
}) => {
  return (
    <nav className="md:hidden fixed bottom-3 left-4 right-4 z-40 max-w-sm mx-auto">
      <div className="bg-white/95 backdrop-blur-md border border-[#EAEAE7] rounded-full px-3 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.08)] flex items-center justify-between">
        {/* Tab 1: Today / Home */}
        <button
          onClick={() => onSelectTab('today')}
          className={`flex items-center justify-center w-11 h-11 rounded-full transition cursor-pointer ${
            currentTab === 'today'
              ? 'bg-[#171717] text-white shadow-xs'
              : 'text-[#6B6B6B] hover:text-[#171717] hover:bg-[#F5F5F3]'
          }`}
          aria-label="Today Dashboard"
          title="Today Dashboard"
        >
          <Home className="w-5 h-5 stroke-[2]" />
        </button>

        {/* Tab 2: Meals / Diary */}
        <button
          onClick={() => onSelectTab('diary')}
          className={`flex items-center justify-center w-11 h-11 rounded-full transition cursor-pointer ${
            currentTab === 'diary'
              ? 'bg-[#171717] text-white shadow-xs'
              : 'text-[#6B6B6B] hover:text-[#171717] hover:bg-[#F5F5F3]'
          }`}
          aria-label="Food Diary History"
          title="Diary"
        >
          <Utensils className="w-5 h-5 stroke-[2]" />
        </button>

        {/* Tab 3: Prominent Scan Food Button (Viewfinder Corner Brackets) */}
        <button
          onClick={onOpenScanFood || onOpenAddFood}
          className="flex items-center justify-center w-13 h-13 rounded-full bg-[#0B8062] hover:bg-[#096e54] text-white shadow-md shadow-[#0B8062]/30 active:scale-95 transition cursor-pointer -my-2 border-2 border-white"
          aria-label="Scan Food with Camera"
          title="Scan Food"
        >
          <Scan className="w-6 h-6 stroke-[2.4]" />
        </button>

        {/* Tab 4: Reports / Trends */}
        <button
          onClick={() => onSelectTab('reports')}
          className={`flex items-center justify-center w-11 h-11 rounded-full transition cursor-pointer ${
            currentTab === 'reports'
              ? 'bg-[#171717] text-white shadow-xs'
              : 'text-[#6B6B6B] hover:text-[#171717] hover:bg-[#F5F5F3]'
          }`}
          aria-label="Reports & Progress"
          title="Reports"
        >
          <PieChart className="w-5 h-5 stroke-[2]" />
        </button>

        {/* Tab 5: Settings */}
        <button
          onClick={() => onSelectTab('settings')}
          className={`flex items-center justify-center w-11 h-11 rounded-full transition cursor-pointer ${
            currentTab === 'settings'
              ? 'bg-[#171717] text-white shadow-xs'
              : 'text-[#6B6B6B] hover:text-[#171717] hover:bg-[#F5F5F3]'
          }`}
          aria-label="Settings and Privacy"
          title="Settings"
        >
          <Settings className="w-5 h-5 stroke-[2]" />
        </button>
      </div>
    </nav>
  );
};
