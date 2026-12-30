import {
  addDays,
  addMonths,
  dayMedium,
  monthEnd,
  monthLong,
  monthMedium,
  monthOf,
  monthStart,
} from '../finance/dates';
import type { Day, Month } from '../finance/types';

export interface Period {
  start: Day;
  end: Day;
  /** Reads naturally after "in" or "over", such as "October 2026". */
  label: string;
  /** Set when the period is exactly one calendar month. */
  month?: Month;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_PATTERN =
  /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?(?:\s+(20\d{2}))?/gi;

export const monthPeriod = (month: Month, end: Day): Period => {
  const last = monthEnd(month);
  return {
    start: monthStart(month),
    end: last < end ? last : end,
    label: monthLong(month),
    month,
  };
};

/** All months named in a question. Without a year it is the latest such month. */
export function namedMonths(question: string, end: Day): Month[] {
  const current = monthOf(end);
  return [...question.matchAll(MONTH_PATTERN)].flatMap((m) => {
    // "may" is usually a verb: "may I hire someone?"
    if (m[1] === 'may' && !m[2] && !/\b(?:in|since|for|of|vs|and|to)\s+may\b/.test(question))
      return [];
    const number = String(MONTHS.indexOf((m[1] ?? '').slice(0, 3).toLowerCase()) + 1).padStart(
      2,
      '0',
    );
    if (m[2]) return [`${m[2]}-${number}`];
    const guess = `${current.slice(0, 4)}-${number}`;
    return [guess > current ? addMonths(guess, -12) : guess];
  });
}

/** Finds the period in a question. "Now" is the last day there is data for. */
export function parsePeriod(question: string, range: { start: Day; end: Day }): Period | null {
  const q = question.toLowerCase();
  const { end } = range;
  const month = monthOf(end);

  const back =
    /\b(?:last|past|previous)\s+(\d{1,3}|two|three|six|twelve)\s+(day|week|month)s?\b/.exec(q);
  if (back) {
    const words: Record<string, number> = { two: 2, three: 3, six: 6, twelve: 12 };
    const n = words[back[1] ?? ''] ?? Number(back[1]);
    if (n > 0) {
      if (back[2] === 'month') {
        const first = addMonths(month, -n);
        const last = addMonths(month, -1);
        return {
          start: monthStart(first),
          end: monthEnd(last),
          label: n === 1 ? monthLong(last) : `${monthMedium(first)} to ${monthMedium(last)}`,
        };
      }
      const days = back[2] === 'week' ? n * 7 : n;
      return { start: addDays(end, 1 - days), end, label: `the ${days} days to ${dayMedium(end)}` };
    }
  }

  const [named] = namedMonths(question.toLowerCase(), end);
  if (named) {
    if (/\bsince\b/.test(q))
      return { start: monthStart(named), end, label: `the time since ${monthLong(named)}` };
    return monthPeriod(named, end);
  }
  if (/\b(?:last|previous|past) month\b/.test(q)) return monthPeriod(addMonths(month, -1), end);
  if (/\bthis month\b|\bmonth to date\b/.test(q)) return monthPeriod(month, end);
  if (/\b(?:last|this|past) week\b/.test(q)) {
    return { start: addDays(end, -6), end, label: `the week to ${dayMedium(end)}` };
  }
  if (/\bquarter\b/.test(q)) {
    const quarter =
      Math.floor((Number(month.slice(5)) - 1) / 3) - (/\b(?:last|previous)\b/.test(q) ? 1 : 0);
    const first = addMonths(`${month.slice(0, 4)}-01`, quarter * 3);
    const last = monthEnd(addMonths(first, 2));
    return {
      start: monthStart(first),
      end: last < end ? last : end,
      label: `Q${Math.floor((Number(first.slice(5)) - 1) / 3) + 1} ${first.slice(0, 4)}`,
    };
  }
  const year = /\b(20\d{2})\b/.exec(q)?.[1];
  if (year || /\bthis year\b|\blast year\b|\byear to date\b/.test(q)) {
    const y = year ?? String(Number(month.slice(0, 4)) - (/\blast year\b/.test(q) ? 1 : 0));
    const last = `${y}-12-31`;
    return { start: `${y}-01-01`, end: last < end ? last : end, label: y };
  }
  if (/\b(?:all time|ever|in total|so far)\b/.test(q)) {
    return { ...range, label: `the whole period since ${dayMedium(range.start)}` };
  }
  return null;
}
