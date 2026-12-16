/** Format a Date as a local YYYY-MM-DD key without UTC timezone drift. */
export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parse a YYYY-MM-DD string as local midnight (avoiding UTC offset shifts),
 * or parse full ISO timestamps via Date. Returns null if invalid.
 */
export function parseLocalDate(dateStr: string | null | undefined): Date | null {
  if (!dateStr) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [year, month, day] = dateStr.split('-').map(Number);
    const parsed = new Date(year, month - 1, day);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(dateStr);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/** Parse "HH:MM" into total minutes from midnight. */
export function parseTimeToMinutes(time24: string): number {
  if (!time24) return 0;
  const [h, m] = time24.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Split "HH:MM" (24h) into 12-hour time string and AM/PM period. */
export function formatTime12hParts(time24: string): { time: string; period: 'AM' | 'PM' } {
  if (!time24 || !time24.includes(':')) {
    return { time: time24 || '', period: 'AM' };
  }
  const [hourStr, minStr] = time24.split(':');
  const hour = Number(hourStr);
  if (isNaN(hour)) {
    return { time: time24, period: 'AM' };
  }
  const period: 'AM' | 'PM' = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return { time: `${hour12}:${minStr}`, period };
}

/** Format "HH:MM" (24h) as "h:mm AM/PM". */
export function formatTime12h(time24: string): string {
  if (!time24) return '';
  const { time, period } = formatTime12hParts(time24);
  return time ? `${time} ${period}` : '';
}

/** Calculate duration between two "HH:MM" times in hours (rounded to 1 decimal). */
export function getDurationHours(start24: string, end24: string): number {
  const totalMinutes = parseTimeToMinutes(end24) - parseTimeToMinutes(start24);
  if (totalMinutes <= 0) return 0;
  return Math.round((totalMinutes / 60) * 10) / 10;
}

/** Format a YYYY-MM-DD or ISO date string for display in the user's locale. */
export function formatDisplayDate(
  dateStr: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' },
  fallback: string = ''
): string {
  const d = parseLocalDate(dateStr);
  if (!d) return fallback;
  return d.toLocaleDateString(undefined, options);
}
