import { type CategoryId, isOperational } from './categories';
import { addDays, daysBetween } from './dates';
import { merchantOf } from './merchant';
import type { Cents, Day, Transaction } from './types';

export interface Recurring {
  merchant: string;
  category: CategoryId;
  /** The latest amount, signed. */
  amount: Cents;
  /** The usual amount before the latest one, signed. */
  previousAmount: Cents;
  /** Signed cents per month. */
  monthly: Cents;
  every: 'week' | 'month' | 'quarter' | 'year';
  last: Day;
  next: Day;
  count: number;
  /** Always the same amount, as with a subscription. */
  fixed: boolean;
}

const RHYTHMS = [
  { every: 'week', days: 7, slack: 2, perMonth: 52 / 12, least: 4 },
  { every: 'month', days: 30.4, slack: 5, perMonth: 1, least: 3 },
  { every: 'quarter', days: 91, slack: 10, perMonth: 1 / 3, least: 3 },
  { every: 'year', days: 365, slack: 15, perMonth: 1 / 12, least: 2 },
] as const;

export const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? (sorted[middle] ?? 0)
    : Math.round(((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2);
};

/**
 * Payments that come back at a steady rhythm for a steady amount. A series
 * that has missed its next date by more than half a period has ended.
 */
export function findRecurring(transactions: readonly Transaction[]): Recurring[] {
  const end = transactions[transactions.length - 1]?.date;
  if (!end) return [];
  const groups = new Map<string, Transaction[]>();
  for (const t of transactions) {
    if (!isOperational(t.category)) continue;
    const key = `${t.amount > 0 ? 'in' : 'out'}:${merchantOf(t.description).toLowerCase()}`;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }

  const found: Recurring[] = [];
  for (const group of groups.values()) {
    const latest = group[group.length - 1];
    if (!latest || group.length < 2) continue;
    const gaps = group.slice(1).map((t, i) => daysBetween(group[i]?.date ?? t.date, t.date));
    const rhythm = RHYTHMS.find(
      (r) =>
        group.length >= r.least &&
        gaps.filter((g) => Math.abs(g - r.days) <= r.slack).length >= gaps.length * 0.8,
    );
    if (!rhythm) continue;
    const before = group.slice(0, -1).map((t) => t.amount);
    const usual = median(before);
    const steady = before.filter((a) => Math.abs(a - usual) <= Math.abs(usual) * 0.25).length;
    if (steady < before.length * 0.8) continue;
    const next = addDays(latest.date, Math.round(rhythm.days));
    if (daysBetween(next, end) > rhythm.days / 2) continue;
    found.push({
      merchant: merchantOf(latest.description),
      category: latest.category,
      amount: latest.amount,
      previousAmount: usual,
      monthly: Math.round(latest.amount * rhythm.perMonth),
      every: rhythm.every,
      last: latest.date,
      next,
      count: group.length,
      fixed: before.every((a) => Math.abs(a - usual) <= Math.abs(usual) * 0.02),
    });
  }
  return found.sort((a, b) => Math.abs(b.monthly) - Math.abs(a.monthly));
}
