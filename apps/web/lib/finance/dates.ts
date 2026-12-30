import type { Day, Month } from './types';

const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');

/** Days are handled in UTC so that no time zone can shift them. */
const toMs = (day: Day) => Date.parse(`${day}T00:00:00Z`);
const fromMs = (ms: number): Day => new Date(ms).toISOString().slice(0, 10);

export const today = (now = new Date()): Day =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

export function isValidDay(day: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(toMs(day)) && fromMs(toMs(day)) === day;
}

export const makeDay = (y: number, m: number, d: number): Day | null => {
  const day = `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}`;
  return isValidDay(day) ? day : null;
};

export const addDays = (day: Day, n: number): Day => fromMs(toMs(day) + n * DAY_MS);
/** Days from a to b; 0 for the same day. */
export const daysBetween = (a: Day, b: Day): number => Math.round((toMs(b) - toMs(a)) / DAY_MS);

export const monthOf = (day: Day): Month => day.slice(0, 7);
export const monthStart = (month: Month): Day => `${month}-01`;

export function addMonths(month: Month, n: number): Month {
  const [y = 0, m = 1] = month.split('-').map(Number);
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${pad((((index % 12) + 12) % 12) + 1)}`;
}

export const monthEnd = (month: Month): Day => addDays(monthStart(addMonths(month, 1)), -1);

export function monthsFrom(first: Month, last: Month): Month[] {
  const months: Month[] = [];
  for (let m = first; m <= last; m = addMonths(m, 1)) months.push(m);
  return months;
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' });
  return (day: Day) => formatter.format(toMs(day));
};
const shortMonth = format({ month: 'short' });
const longMonth = format({ month: 'long', year: 'numeric' });
const mediumMonth = format({ month: 'short', year: 'numeric' });
const mediumDay = format({ day: 'numeric', month: 'short', year: 'numeric' });
const shortDay = format({ day: 'numeric', month: 'short' });

export const monthShort = (m: Month) => shortMonth(monthStart(m));
export const monthLong = (m: Month) => longMonth(monthStart(m));
export const monthMedium = (m: Month) => mediumMonth(monthStart(m));
export const dayMedium = (d: Day) => mediumDay(d);
export const dayShort = (d: Day) => shortDay(d);
