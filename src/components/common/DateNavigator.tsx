import React, { useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  formatDisplayDate,
  formatFullDatePill,
  shiftDate,
  getSurroundingDates,
  getTodayDateString,
  NEPAL_TIMEZONE,
} from '../../utils/nepalTime';

interface DateNavigatorProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  timezone?: string;
  /** 'pill' matches the airy botanical date pill with expandable weekly strip; 'full' shows the 7-day strip open by default */
  variant?: 'pill' | 'full';
}

export const DateNavigator: React.FC<DateNavigatorProps> = ({
  selectedDate,
  onSelectDate,
  timezone = NEPAL_TIMEZONE,
  variant = 'full',
}) => {
  const [expanded, setExpanded] = useState(variant === 'full');
  const todayStr = getTodayDateString(timezone);
  const isToday = selectedDate === todayStr;
  const surroundingDates = getSurroundingDates(selectedDate, 3, 3, timezone);

  const parts = selectedDate.split('-').map(Number);
  const selectedDateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  const monthYearLabel = selectedDateObj.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  if (variant === 'pill') {
    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Botanical Floating Date Pill (Reference Image 1) */}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            aria-label="Toggle weekly date selector"
            className="kio-pill inline-flex items-center gap-2.5 pl-3.5 pr-3 py-2 text-xs sm:text-[13px] font-semibold text-ink cursor-pointer min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Calendar className="w-4 h-4 text-accent-text stroke-[1.9] shrink-0" />
            <span className="tabular-nums">{formatFullDatePill(selectedDate, timezone)}</span>
            <ChevronDown
              className={`w-4 h-4 text-ink-muted transition-transform ${
                expanded ? 'rotate-180' : ''
              }`}
            />
          </button>

          {/* Compact Prev / Next Day Steppers */}
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectDate(shiftDate(selectedDate, -1))}
              aria-label="Previous day"
              title="Previous day"
              className="w-9 h-9 kio-pill flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ChevronLeft className="w-4 h-4 stroke-[2]" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(shiftDate(selectedDate, 1))}
              aria-label="Next day"
              title="Next day"
              className="w-9 h-9 kio-pill flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ChevronRight className="w-4 h-4 stroke-[2]" />
            </button>
            {!isToday && (
              <button
                type="button"
                onClick={() => onSelectDate(todayStr)}
                className="text-xs font-semibold text-accent-text bg-accent-soft px-3 py-1.5 rounded-full hover:opacity-90 transition cursor-pointer min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Today
              </button>
            )}
          </div>
        </div>

        {/* Expandable Compact Weekly Strip (Reference Image 2 strength) */}
        {expanded && (
          <div className="w-full kio-card rounded-2xl p-3 animate-fade-in">
            <div className="flex items-center justify-between gap-2 mb-2 px-1">
              <button
                type="button"
                onClick={() => onSelectDate(shiftDate(selectedDate, -7))}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-subtle hover:bg-elevated text-ink-muted hover:text-ink transition cursor-pointer"
                aria-label="Previous week"
              >
                <ChevronLeft className="w-4 h-4 stroke-[2]" />
              </button>
              <span className="text-xs font-semibold text-ink-muted">{monthYearLabel}</span>
              <button
                type="button"
                onClick={() => onSelectDate(shiftDate(selectedDate, 7))}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-subtle hover:bg-elevated text-ink-muted hover:text-ink transition cursor-pointer"
                aria-label="Next week"
              >
                <ChevronRight className="w-4 h-4 stroke-[2]" />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {surroundingDates.map((d) => {
                const isSelected = d.dateStr === selectedDate;
                return (
                  <button
                    key={d.dateStr}
                    type="button"
                    onClick={() => onSelectDate(d.dateStr)}
                    aria-pressed={isSelected}
                    aria-label={`Select ${d.dateStr}${d.isToday ? ' (Today)' : ''}`}
                    className={`flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition min-h-[48px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                      isSelected
                        ? 'kio-cta-primary'
                        : 'text-ink-muted hover:bg-subtle hover:text-ink'
                    }`}
                  >
                    <span
                      className={`text-[10px] uppercase font-semibold leading-tight ${
                        isSelected ? 'text-white/85' : 'text-ink-muted'
                      }`}
                    >
                      {d.dayAbbr}
                    </span>
                    <span className="text-xs sm:text-sm font-bold tabular-nums mt-0.5 leading-tight">
                      {d.dayNum}
                    </span>
                    {d.isToday && !isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-accent mt-1" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full kio-card rounded-2xl p-3 sm:p-3.5 mb-4">
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2 mb-2.5 px-0.5">
        <button
          type="button"
          onClick={() => onSelectDate(shiftDate(selectedDate, -7))}
          className="w-8 h-8 flex items-center justify-center rounded-full bg-subtle hover:bg-elevated text-ink-muted hover:text-ink transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-label="Previous week"
          title="Previous week"
        >
          <ChevronLeft className="w-4 h-4 stroke-[2]" />
        </button>

        <div className="flex items-center gap-2">
          <div className="text-center">
            <span className="text-xs sm:text-sm font-semibold text-ink block leading-tight">
              {formatDisplayDate(selectedDate, timezone)}
            </span>
            <span className="text-[10px] text-ink-muted font-medium leading-tight">
              {monthYearLabel}
            </span>
          </div>

          {!isToday && (
            <button
              type="button"
              onClick={() => onSelectDate(todayStr)}
              className="text-[11px] font-semibold text-accent-text bg-accent-soft px-2.5 py-0.5 rounded-full hover:opacity-90 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Today
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelectDate(shiftDate(selectedDate, 7))}
          className="w-8 h-8 flex items-center justify-center rounded-full bg-subtle hover:bg-elevated text-ink-muted hover:text-ink transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-label="Next week"
          title="Next week"
        >
          <ChevronRight className="w-4 h-4 stroke-[2]" />
        </button>
      </div>

      {/* Horizontal 7-Day Strip */}
      <div className="grid grid-cols-7 gap-1">
        {surroundingDates.map((d) => {
          const isSelected = d.dateStr === selectedDate;
          return (
            <button
              key={d.dateStr}
              type="button"
              onClick={() => onSelectDate(d.dateStr)}
              aria-pressed={isSelected}
              aria-label={`Select ${d.dateStr}${d.isToday ? ' (Today)' : ''}`}
              className={`flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition min-h-[48px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                isSelected
                  ? 'kio-cta-primary'
                  : 'text-ink-muted hover:bg-subtle hover:text-ink'
              }`}
            >
              <span
                className={`text-[10px] uppercase font-semibold leading-tight ${
                  isSelected ? 'text-white/85' : 'text-ink-muted'
                }`}
              >
                {d.dayAbbr}
              </span>
              <span className="text-xs sm:text-sm font-bold tabular-nums mt-0.5 leading-tight">
                {d.dayNum}
              </span>
              {d.isToday && !isSelected && (
                <span className="w-1.5 h-1.5 rounded-full bg-accent mt-1" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
