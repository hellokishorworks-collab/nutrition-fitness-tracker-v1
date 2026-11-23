import { describe, it, expect } from 'vitest';
import {
  NEPAL_TIMEZONE,
  getTodayDateString,
  shiftDate,
  formatDisplayDate,
  getSurroundingDates,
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
});
