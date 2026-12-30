import { addMonths, monthOf } from './dates';
import type { Ledger, MonthSummary } from './ledger';
import type { Cents, Day, Decision } from './types';

export interface DecisionCheck {
  before: Cents;
  after: Cents;
  change: Cents;
  /** How many full months since the decision went into "after". */
  months: number;
  verdict: 'better' | 'as_expected' | 'worse';
}

const average = (months: MonthSummary[], pick: (m: MonthSummary) => Cents) =>
  Math.round(months.reduce((sum, m) => sum + pick(m), 0) / months.length);

/**
 * Compares the three full months before a decision with up to three after it.
 * The month of the decision itself belongs to neither. Null until there is a
 * full month on both sides.
 */
export function checkDecision(decision: Decision, ledger: Ledger): DecisionCheck | null {
  const month = monthOf(decision.date);
  const full = ledger.months.filter((m) => m.complete);
  const before = full.filter((m) => m.month < month).slice(-3);
  const after = full.filter((m) => m.month > month && m.month <= addMonths(month, 3));
  if (!before.length || !after.length) return null;

  const pick = (m: MonthSummary) => m[decision.metric];
  const result = { before: average(before, pick), after: average(after, pick) };
  const change = result.after - result.before;
  // Lower costs are better, so flip them before comparing.
  const direction = decision.metric === 'costs' ? -1 : 1;
  const difference = (change - decision.expectedChange) * direction;
  const tolerance = Math.max(Math.abs(decision.expectedChange) * 0.2, 5_000);
  return {
    ...result,
    change,
    months: after.length,
    verdict: difference > tolerance ? 'better' : difference < -tolerance ? 'worse' : 'as_expected',
  };
}

export const isDue = (decision: Decision, today: Day) =>
  !decision.outcome && decision.reviewDate <= today;
