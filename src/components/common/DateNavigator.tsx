import React from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import {
  formatDisplayDate,
  shiftDate,
  getSurroundingDates,
  getTodayDateString,
  NEPAL_TIMEZONE,
} from '../../utils/nepalTime';

interface DateNavigatorProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  timezone?: string;
}

export const DateNavigator: React.FC<DateNavigatorProps> = ({
  selectedDate,
  onSelectDate,
  timezone = NEPAL_TIMEZONE,
}) => {
  const todayStr = getTodayDateString(timezone);
  const isToday = selectedDate === todayStr;

  // 7-day surrounding dates centered on selectedDate (-3 to +3)
  const surroundingDates = getSurroundingDates(selectedDate, 3, 3);

  // Derive month & year from selected date for clean header (e.g., "October 2026")
  const parts = selectedDate.split('-').map(Number);
  const selectedDateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  const monthYearLabel = selectedDateObj.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="w-full bg-white border border-[#EAEAE7] rounded-2xl p-3 sm:p-4 mb-5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      {/* Top row: Month & Year navigation */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <button
          onClick={() => onSelectDate(shiftDate(selectedDate, -7))}
          className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#EAEAE7] bg-[#F5F5F3] hover:bg-[#EAEAE7] text-[#777777] hover:text-[#171717] transition cursor-pointer min-h-[36px] min-w-[36px]"
          aria-label="Previous week"
          title="Previous week"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2">
          <div className="text-center">
            <span className="text-sm font-semibold text-[#171717] block leading-tight">
              {monthYearLabel}
            </span>
            <span className="text-[11px] text-[#777777] font-medium leading-tight">
              {formatDisplayDate(selectedDate, timezone)}
            </span>
          </div>

          {!isToday && (
            <button
              onClick={() => onSelectDate(todayStr)}
              className="ml-1 text-[11px] font-semibold text-[#19B58A] bg-[#E4F6EF] px-2 py-0.5 rounded-full hover:bg-[#d0f0e3] transition cursor-pointer"
            >
              Today
            </button>
          )}
        </div>

        <button
          onClick={() => onSelectDate(shiftDate(selectedDate, 7))}
          className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#EAEAE7] bg-[#F5F5F3] hover:bg-[#EAEAE7] text-[#777777] hover:text-[#171717] transition cursor-pointer min-h-[36px] min-w-[36px]"
          aria-label="Next week"
          title="Next week"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Horizontal 7-day strip */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {surroundingDates.map((d) => {
          const isSelected = d.dateStr === selectedDate;
          return (
            <button
              key={d.dateStr}
              onClick={() => onSelectDate(d.dateStr)}
              className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl transition min-h-[46px] cursor-pointer ${
                isSelected
                  ? 'bg-[#19B58A] text-white shadow-sm'
                  : 'text-[#777777] hover:bg-[#F5F5F3] hover:text-[#171717]'
              }`}
            >
              <span
                className={`text-[11px] uppercase font-medium leading-tight ${
                  isSelected ? 'text-white/90' : 'text-[#999999]'
                }`}
              >
                {d.dayAbbr}
              </span>
              <span className="text-xs sm:text-sm font-semibold tabular-nums mt-0.5 leading-tight">
                {d.dayNum}
              </span>
              {d.isToday && !isSelected && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#19B58A] mt-1" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
