import { describe, it, expect } from 'vitest';
import {
  NEPAL_TIMEZONE,
  getTodayDateString,
  getCurrentTimeString,
  getTimeOfDayGreeting,
  shiftDate,
  formatDisplayDate,
  formatFullDatePill,
  getSurroundingDates,
  getPastDates,
} from '../utils/nepalTime';

describe('nepalTime', () => {
  it('returns YYYY-MM-DD formatted date string for Asia/Kathmandu', () => {
    const today = getTodayDateString(NEPAL_TIMEZONE);
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('shifts dates cleanly across month and year boundaries', () => {
    expect(shiftDate('2026-01-31', 1)).toBe('2026-02-01');
    expect(shiftDate('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftDate('2024-02-28', 1)).toBe('2024-02-29'); // leap year
  });

  it('formats today with Today prefix and generates 7 surrounding dates', () => {
    const today = getTodayDateString(NEPAL_TIMEZONE);
    expect(formatDisplayDate(today, NEPAL_TIMEZONE)).toMatch(/^Today, /);

    const surrounding = getSurroundingDates('2026-10-14', 3, 3);
    expect(surrounding).toHaveLength(7);
    expect(surrounding[0].dateStr).toBe('2026-10-11');
    expect(surrounding[3].dateStr).toBe('2026-10-14');
    expect(surrounding[6].dateStr).toBe('2026-10-17');
  });

  it('formats timezone-accurate HH:mm time strings and generates past N dates', () => {
    // 2026-10-14T00:00:00Z in Asia/Kathmandu (+05:45) is 05:45
    const fixedDate = new Date('2026-10-14T00:00:00Z');
    expect(getCurrentTimeString(NEPAL_TIMEZONE, fixedDate)).toBe('05:45');
    expect(getCurrentTimeString('UTC', fixedDate)).toBe('00:00');

    const past14 = getPastDates(14, NEPAL_TIMEZONE);
    expect(past14).toHaveLength(14);
    expect(past14[0]).toBe(getTodayDateString(NEPAL_TIMEZONE));
    expect(past14[1]).toBe(shiftDate(past14[0], -1));
  });

  it('returns timezone-aware greeting and full date pill format', () => {
    expect(getTimeOfDayGreeting('UTC', new Date('2026-10-14T08:00:00Z'))).toBe('Good Morning');
    expect(getTimeOfDayGreeting('UTC', new Date('2026-10-14T14:00:00Z'))).toBe('Good Afternoon');
    expect(getTimeOfDayGreeting('UTC', new Date('2026-10-14T19:30:00Z'))).toBe('Good Evening');
    expect(formatFullDatePill('2025-04-29', NEPAL_TIMEZONE)).toContain('Apr 29, 2025');
  });
});
