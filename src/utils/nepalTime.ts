/**
 * Timezone & Date Utilities with Nepal Time (UTC+05:45) as first-class default.
 */

export const NEPAL_TIMEZONE = 'Asia/Kathmandu';
export const NEPAL_OFFSET_MINUTES = 345; // +5 hours and 45 minutes

/**
 * Returns the current date in YYYY-MM-DD format based on the given timezone (defaults to Asia/Kathmandu)
 */
export function getTodayDateString(timezone: string = NEPAL_TIMEZONE): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(new Date());
  } catch {
    // Fallback if timezone string is unsupported
    const now = new Date();
    const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
    const nepalDate = new Date(utc + (NEPAL_OFFSET_MINUTES * 60000));
    return nepalDate.toISOString().slice(0, 10);
  }
}

/**
 * Returns the current 24-hour HH:mm time string in the given timezone (defaults to Asia/Kathmandu).
 */
export function getCurrentTimeString(timezone: string = NEPAL_TIMEZONE, date: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const formatted = formatter.format(date);
    return formatted.startsWith('24:') ? `00:${formatted.slice(3)}` : formatted;
  } catch {
    const utc = date.getTime() + date.getTimezoneOffset() * 60000;
    const nepalDate = new Date(utc + NEPAL_OFFSET_MINUTES * 60000);
    const h = String(nepalDate.getUTCHours()).padStart(2, '0');
    const m = String(nepalDate.getUTCMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }
}

/**
 * Formats a YYYY-MM-DD string into a human readable label e.g., "Tuesday, Oct 14"
 */
export function formatDisplayDate(dateStr: string, timezone: string = NEPAL_TIMEZONE): string {
  const todayStr = getTodayDateString(timezone);
  const parts = dateStr.split('-').map(Number);
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);

  if (dateStr === todayStr) {
    return 'Today, ' + dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  // Calculate yesterday & tomorrow
  const yesterdayObj = new Date(dateObj);
  yesterdayObj.setDate(yesterdayObj.getDate() - 1);

  return dateObj.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Shifts a YYYY-MM-DD string by a given number of days (+1 for next, -1 for prev)
 */
export function shiftDate(dateStr: string, daysDelta: number): string {
  const parts = dateStr.split('-').map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  date.setDate(date.getDate() + daysDelta);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns a list of dates around the given date for a horizontal date picker (e.g. 7 days: -3 to +3)
 */
export function getSurroundingDates(
  centerDateStr: string,
  rangeBefore: number = 3,
  rangeAfter: number = 3,
  timezone: string = NEPAL_TIMEZONE
): { dateStr: string; dayAbbr: string; dayNum: number; isToday: boolean }[] {
  const today = getTodayDateString(timezone);
  const dates = [];
  for (let i = -rangeBefore; i <= rangeAfter; i++) {
    const curDateStr = shiftDate(centerDateStr, i);
    const parts = curDateStr.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    dates.push({
      dateStr: curDateStr,
      dayAbbr: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
      dayNum: d.getDate(),
      isToday: curDateStr === today,
    });
  }
  return dates;
}

/**
 * Returns a localized time-of-day greeting based on the user's timezone hour.
 */
export function getTimeOfDayGreeting(
  timezone: string = NEPAL_TIMEZONE,
  date: Date = new Date()
): 'Good Morning' | 'Good Afternoon' | 'Good Evening' {
  const timeStr = getCurrentTimeString(timezone, date);
  const hour = parseInt(timeStr.slice(0, 2), 10);
  if (Number.isNaN(hour) || hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

/**
 * Formats a YYYY-MM-DD string into a human readable label e.g., "Tue, Apr 29, 2025" or "Today, Nov 23"
 */
export function formatFullDatePill(dateStr: string, timezone: string = NEPAL_TIMEZONE): string {
  const todayStr = getTodayDateString(timezone);
  const parts = dateStr.split('-').map(Number);
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  const formatted = dateObj.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return dateStr === todayStr ? `Today · ${formatted}` : formatted;
}

/**
 * Returns the past N calendar dates (inclusive of today) in YYYY-MM-DD format for the given timezone.
 */
export function getPastDates(days: number, timezone: string = NEPAL_TIMEZONE): string[] {
  const today = getTodayDateString(timezone);
  const count = Math.max(1, Math.floor(days));
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    result.push(shiftDate(today, -i));
  }
  return result;
}
