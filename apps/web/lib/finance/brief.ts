import type { CategoryId } from './categories';
import { addDays } from './dates';
import { findInsights, type Insight } from './insights';
import { type Ledger, spendingOf, type Summary, summarize } from './ledger';
import { findRecurring, type Recurring } from './recurring';
import type { Cents, Transaction } from './types';

export interface Brief {
  week: Summary;
  previous: Summary;
  cash: Cents | null;
  cashChange: Cents;
  /** Largest payments of the week. */
  largest: Transaction[];
  spending: { category: CategoryId; amount: Cents }[];
  upcoming: Recurring[];
  insights: Insight[];
}

/** The last seven days of data against the seven before. */
export function buildBrief(ledger: Ledger, currency: string): Brief | null {
  const { range, transactions } = ledger;
  if (!range) return null;
  const start = addDays(range.end, -6);
  const week = summarize(transactions, start, range.end);
  const horizon = addDays(range.end, 14);
  return {
    week,
    previous: summarize(transactions, addDays(start, -7), addDays(start, -1)),
    cash: ledger.cashAt(range.end),
    cashChange: week.moneyIn - week.moneyOut,
    largest: transactions
      .filter((t) => t.date >= start)
      .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
      .slice(0, 5),
    spending: spendingOf(week),
    upcoming: findRecurring(transactions)
      .filter((r) => r.amount < 0 && r.next <= horizon)
      .sort((a, b) => (a.next < b.next ? -1 : 1)),
    insights: findInsights(ledger, currency).slice(0, 3),
  };
}
