import { categoryName, isOperational, kindOf } from './categories';
import { addDays, dayMedium, daysBetween, monthLong } from './dates';
import { formatRunway } from './forecast';
import { type Ledger, spendingOf } from './ledger';
import { merchantOf } from './merchant';
import { money, moneyExact, percent } from './money';
import { findRecurring } from './recurring';
import type { Cents, Transaction } from './types';

export type Severity = 'critical' | 'warning' | 'good' | 'info';

export interface Insight {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  href: string;
  action: string;
}

const RANK: Record<Severity, number> = { critical: 0, warning: 1, good: 2, info: 3 };

export const transactionsLink = (params: Record<string, string>) =>
  `/transactions?${new URLSearchParams(params).toString()}`;

/** The same amount taken twice by one company within three days. */
export function findDuplicates(transactions: readonly Transaction[], since: string) {
  const pairs: { merchant: string; amount: Cents; first: string; second: string }[] = [];
  const recent = transactions.filter(
    (t) => t.date >= since && t.amount <= -1_000 && isOperational(t.category),
  );
  const lastSeen = new Map<string, Transaction>();
  for (const t of recent) {
    const merchant = merchantOf(t.description);
    const key = `${merchant.toLowerCase()}|${t.amount}`;
    const previous = lastSeen.get(key);
    if (previous && daysBetween(previous.date, t.date) <= 3) {
      pairs.push({ merchant, amount: -t.amount, first: previous.date, second: t.date });
    }
    lastSeen.set(key, t);
  }
  return pairs;
}

/** Revenue per payer over a period, largest first. */
export function topPayers(transactions: readonly Transaction[], start: string, end: string) {
  const totals = new Map<string, Cents>();
  for (const t of transactions) {
    if (t.date < start || t.date > end || kindOf(t.category) !== 'revenue') continue;
    const name = merchantOf(t.description);
    totals.set(name, (totals.get(name) ?? 0) + t.amount);
  }
  return [...totals]
    .map(([name, amount]) => ({ name, amount }))
    .filter((p) => p.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}

/** Payment processors pay out for many customers at once. */
export const PROCESSOR =
  /stripe|paypal|shopify|square|gumroad|paddle|lemon|mollie|adyen|midtrans|xendit/i;

/** What deserves attention right now, most urgent first. */
export function findInsights(ledger: Ledger, currency: string): Insight[] {
  const { overview, range, months, transactions } = ledger;
  if (!overview || !range) return [];
  const insights: Insight[] = [];
  const show = (cents: Cents) => money(cents, currency);

  const { runwayMonths: runway } = overview;
  if (overview.runwayState === 'empty') {
    insights.push({
      id: 'empty',
      severity: 'critical',
      title: 'The account is empty',
      detail: `The balance is ${show(overview.cash ?? 0)}.`,
      href: '/scenarios',
      action: 'Look at options',
    });
  } else if (runway !== null && runway < 9) {
    insights.push({
      id: 'runway',
      severity: runway < 6 ? 'critical' : 'warning',
      title: `${formatRunway(runway)} of runway left`,
      detail: `At ${show(-overview.net)} a month, the money runs out around ${overview.zeroDay ? dayMedium(overview.zeroDay) : 'then'}. Raising money or cutting costs often takes six months.`,
      href: '/scenarios',
      action: 'Try a scenario',
    });
  } else if (overview.runwayState === 'profitable') {
    insights.push({
      id: 'profitable',
      severity: 'good',
      title: 'You earn more than you spend',
      detail: `On average ${show(overview.net)} a month is left over.`,
      href: '/pl',
      action: 'See profit and loss',
    });
  }

  const full = months.filter((m) => m.complete);
  const last = full[full.length - 1];
  const earlier = full.slice(-4, -1);
  if (last && earlier.length >= 2) {
    const usualRevenue = earlier.reduce((sum, m) => sum + m.revenue, 0) / earlier.length;
    if (usualRevenue > 0 && last.revenue < usualRevenue * 0.8) {
      insights.push({
        id: 'revenue-drop',
        severity: 'warning',
        title: `Revenue fell ${percent(1 - last.revenue / usualRevenue)} in ${monthLong(last.month)}`,
        detail: `${show(last.revenue)} against ${show(usualRevenue)} in a usual month.`,
        href: '/pl',
        action: 'See profit and loss',
      });
    } else if (usualRevenue > 0 && last.revenue > usualRevenue * 1.15) {
      insights.push({
        id: 'revenue-up',
        severity: 'good',
        title: `Revenue grew ${percent(last.revenue / usualRevenue - 1)} in ${monthLong(last.month)}`,
        detail: `${show(last.revenue)} against ${show(usualRevenue)} in a usual month.`,
        href: '/pl',
        action: 'See profit and loss',
      });
    }

    const jumps = spendingOf(last)
      .map(({ category, amount }) => ({
        category,
        amount,
        usual: earlier.reduce((sum, m) => sum - (m.byCategory[category] ?? 0), 0) / earlier.length,
      }))
      .filter((c) => c.amount - c.usual > last.costs * 0.03 && c.amount > c.usual * 1.35)
      .sort((a, b) => b.amount - b.usual - (a.amount - a.usual))
      .slice(0, 2);
    for (const { category, amount, usual } of jumps) {
      insights.push({
        id: `jump-${category}`,
        severity: 'warning',
        title:
          usual > 0
            ? `${categoryName(category)} is up ${percent(amount / usual - 1)}`
            : `New cost: ${categoryName(category).toLowerCase()}`,
        detail: `${show(amount)} in ${monthLong(last.month)}, usually ${show(usual)}.`,
        href: transactionsLink({ category, from: last.start, to: last.end }),
        action: 'See payments',
      });
    }
  }

  const recent = addDays(range.end, -89);
  const payers = topPayers(transactions, recent, range.end);
  const total = payers.reduce((sum, p) => sum + p.amount, 0);
  const biggest = payers.find((p) => !PROCESSOR.test(p.name));
  if (biggest && total > 0 && biggest.amount / total > 0.3) {
    insights.push({
      id: 'concentration',
      severity: 'warning',
      title: `${percent(biggest.amount / total)} of revenue comes from ${biggest.name}`,
      detail: `${show(biggest.amount)} in the last 90 days. Losing them would hurt.`,
      href: transactionsLink({ q: biggest.name, from: recent, to: range.end }),
      action: 'See payments',
    });
  }

  for (const r of findRecurring(transactions)) {
    if (!r.fixed || r.amount >= 0 || r.previousAmount >= 0) continue;
    const rise = r.amount / r.previousAmount - 1;
    if (rise < 0.08 || r.previousAmount - r.amount < 500) continue;
    insights.push({
      id: `price-${r.merchant}`,
      severity: 'info',
      title: `${r.merchant} went up ${percent(rise)}`,
      detail: `From ${moneyExact(-r.previousAmount, currency)} to ${moneyExact(-r.amount, currency)} a ${r.every}.`,
      href: transactionsLink({ q: r.merchant }),
      action: 'See payments',
    });
  }

  for (const d of findDuplicates(transactions, addDays(range.end, -59)).slice(0, 3)) {
    insights.push({
      id: `duplicate-${d.merchant}-${d.second}`,
      severity: 'warning',
      title: `${d.merchant} may have charged you twice`,
      detail:
        d.first === d.second
          ? `${moneyExact(d.amount, currency)} twice on ${dayMedium(d.first)}.`
          : `${moneyExact(d.amount, currency)} on ${dayMedium(d.first)} and ${dayMedium(d.second)}.`,
      href: transactionsLink({ q: d.merchant, from: d.first, to: d.second }),
      action: 'Check it',
    });
  }

  return insights.sort((a, b) => RANK[a.severity] - RANK[b.severity]);
}
