import { type CategoryId, type CategoryKind, isCost, isOperational, kindOf } from './categories';
import {
  addDays,
  daysBetween,
  monthEnd,
  monthLong,
  monthMedium,
  monthOf,
  monthsFrom,
  monthStart,
} from './dates';
import type { BalanceAnchor, Cents, Day, Month, Transaction } from './types';

export interface Summary {
  start: Day;
  end: Day;
  count: number;
  /** Everything that reached or left the account, transfers included. */
  moneyIn: Cents;
  moneyOut: Cents;
  revenue: Cents;
  /** Positive. Refunds from suppliers lower it. */
  costs: Cents;
  /** Revenue minus costs. Funding and transfers are not part of it. */
  net: Cents;
  funding: Cents;
  /** Signed totals: costs are negative. */
  byCategory: Partial<Record<CategoryId, Cents>>;
}

export function summarize(transactions: readonly Transaction[], start: Day, end: Day): Summary {
  const s: Summary = {
    start,
    end,
    count: 0,
    moneyIn: 0,
    moneyOut: 0,
    revenue: 0,
    costs: 0,
    net: 0,
    funding: 0,
    byCategory: {},
  };
  for (const t of transactions) {
    if (t.date < start || t.date > end) continue;
    s.count++;
    if (t.amount > 0) s.moneyIn += t.amount;
    else s.moneyOut -= t.amount;
    s.byCategory[t.category] = (s.byCategory[t.category] ?? 0) + t.amount;
    if (kindOf(t.category) === 'revenue') s.revenue += t.amount;
    else if (isCost(t.category)) s.costs -= t.amount;
    else if (kindOf(t.category) === 'funding') s.funding += t.amount;
    if (isOperational(t.category)) s.net += t.amount;
  }
  return s;
}

export interface MonthSummary extends Summary {
  month: Month;
  /** False for a month the statement only covers partly. */
  complete: boolean;
}

export type RunwayState = 'unknown' | 'profitable' | 'burning' | 'empty';

export interface Overview {
  /** Average month, in cents. */
  revenue: Cents;
  costs: Cents;
  net: Cents;
  cash: Cents | null;
  runwayMonths: number | null;
  runwayState: RunwayState;
  /** The day the money runs out at this pace. */
  zeroDay: Day | null;
  /** What the averages are based on, in words. */
  basis: string;
  basisStart: Day;
  basisEnd: Day;
}

/** All figures for one set of transactions. Built once, then only read. */
export interface Ledger {
  transactions: Transaction[];
  /** Days covered, null when there is nothing yet. */
  range: { start: Day; end: Day } | null;
  months: MonthSummary[];
  overview: Overview | null;
  cashAt(day: Day): Cents | null;
}

export const AVERAGE_MONTH = 30.4375;

/** The balance at the end of `day`, counted forwards or back from a known one. */
export function cashAt(
  transactions: readonly Transaction[],
  anchor: BalanceAnchor | null,
  day: Day,
): Cents | null {
  if (!anchor) return null;
  let cash = anchor.amount;
  for (const t of transactions) {
    if (t.date > anchor.date && t.date <= day) cash += t.amount;
    else if (t.date <= anchor.date && t.date > day) cash -= t.amount;
  }
  return cash;
}

function averagesOf(transactions: Transaction[], months: MonthSummary[], start: Day, end: Day) {
  const complete = months.filter((m) => m.complete).slice(-3);
  const firstMonth = complete[0];
  const lastMonth = complete[complete.length - 1];
  if (firstMonth && lastMonth) {
    const average = (pick: (m: MonthSummary) => Cents) =>
      Math.round(complete.reduce((sum, m) => sum + pick(m), 0) / complete.length);
    return {
      revenue: average((m) => m.revenue),
      costs: average((m) => m.costs),
      basis:
        complete.length === 1
          ? monthLong(firstMonth.month)
          : `average of ${complete.length} full months, ${monthMedium(firstMonth.month)} to ${monthMedium(lastMonth.month)}`,
      basisStart: firstMonth.start,
      basisEnd: lastMonth.end,
    };
  }
  // Less than one full month: scale what there is to a month.
  const from = daysBetween(start, end) >= 30 ? addDays(end, -29) : start;
  const days = daysBetween(from, end) + 1;
  const s = summarize(transactions, from, end);
  const scale = Math.max(1, AVERAGE_MONTH / days);
  return {
    revenue: Math.round(s.revenue * scale),
    costs: Math.round(s.costs * scale),
    basis: `estimate from ${days} ${days === 1 ? 'day' : 'days'} of data`,
    basisStart: from,
    basisEnd: end,
  };
}

/** How long cash lasts at a steady monthly result. */
export function runwayOf(
  cash: Cents | null,
  net: Cents,
): { state: RunwayState; months: number | null } {
  if (cash === null) return { state: 'unknown', months: null };
  if (cash <= 0) return { state: 'empty', months: 0 };
  if (net >= 0) return { state: 'profitable', months: null };
  return { state: 'burning', months: cash / -net };
}

export function buildLedger(source: readonly Transaction[], anchor: BalanceAnchor | null): Ledger {
  const transactions = [...source].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const start = transactions[0]?.date;
  const end = transactions[transactions.length - 1]?.date;
  const at = (day: Day) => cashAt(transactions, anchor, day);
  if (!start || !end) {
    return { transactions, range: null, months: [], overview: null, cashAt: at };
  }

  const months = monthsFrom(monthOf(start), monthOf(end)).map((month): MonthSummary => {
    const from = monthStart(month);
    const to = monthEnd(month);
    return {
      ...summarize(transactions, from, to),
      month,
      // Quiet days at the edges are normal, so allow a few without payments.
      complete: daysBetween(from, start) <= 4 && daysBetween(end, to) <= 3,
    };
  });

  const averages = averagesOf(transactions, months, start, end);
  const net = averages.revenue - averages.costs;
  const cash = at(end);
  const runway = runwayOf(cash, net);
  return {
    transactions,
    range: { start, end },
    months,
    overview: {
      ...averages,
      net,
      cash,
      runwayMonths: runway.months,
      runwayState: runway.state,
      zeroDay:
        runway.months !== null && runway.months < 600
          ? addDays(end, Math.floor(runway.months * AVERAGE_MONTH))
          : null,
    },
    cashAt: at,
  };
}

export interface StatementLine {
  category: CategoryId;
  values: Cents[];
  total: Cents;
}

/** Signed totals per category and month for one kind of category. */
export function linesOf(months: readonly Summary[], kind: CategoryKind): StatementLine[] {
  const ids = new Set(
    months
      .flatMap((m) => Object.keys(m.byCategory) as CategoryId[])
      .filter((id) => kindOf(id) === kind),
  );
  return [...ids]
    .map((category) => {
      const values = months.map((m) => m.byCategory[category] ?? 0);
      return { category, values, total: values.reduce((a, b) => a + b, 0) };
    })
    .sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
}

/** Spending per category, largest first. Categories with a net refund are left out. */
export function spendingOf(summary: Summary): { category: CategoryId; amount: Cents }[] {
  return (Object.entries(summary.byCategory) as [CategoryId, Cents][])
    .filter(([id, amount]) => isCost(id) && amount < 0)
    .map(([category, amount]) => ({ category, amount: -amount }))
    .sort((a, b) => b.amount - a.amount);
}

/** The balance at the end of every day from `start` to `end`. */
export function dailyCash(ledger: Ledger, start: Day, end: Day): { day: Day; cash: Cents }[] {
  const before = ledger.cashAt(addDays(start, -1));
  if (before === null) return [];
  const changes = new Map<Day, Cents>();
  for (const t of ledger.transactions) changes.set(t.date, (changes.get(t.date) ?? 0) + t.amount);
  const series: { day: Day; cash: Cents }[] = [];
  let cash = before;
  for (let day = start; day <= end; day = addDays(day, 1)) {
    cash += changes.get(day) ?? 0;
    series.push({ day, cash });
  }
  return series;
}
