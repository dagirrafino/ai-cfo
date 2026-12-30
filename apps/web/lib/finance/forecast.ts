import type { Adjustment, Cents } from './types';

export interface ForecastBase {
  cash: Cents;
  /** Average month. */
  revenue: Cents;
  costs: Cents;
}

export interface ForecastMonth {
  /** 0 is today. */
  index: number;
  cash: Cents;
  revenue: Cents;
  costs: Cents;
}

export interface Forecast {
  months: ForecastMonth[];
  /** Months until the cash is gone; null when it lasts past LONGEST. */
  runwayMonths: number | null;
}

/** Ten years. Past that a forecast says nothing. */
export const LONGEST = 120;

/** Rolls the average month forward and applies the changes of a scenario. */
export function forecast(
  base: ForecastBase,
  adjustments: readonly Adjustment[],
  horizon: number,
): Forecast {
  const months: ForecastMonth[] = [
    { index: 0, cash: base.cash, revenue: base.revenue, costs: base.costs },
  ];
  let cash = base.cash;
  let growth = 1;
  let runwayMonths: number | null = base.cash <= 0 ? 0 : null;

  for (let index = 1; index <= Math.max(horizon, LONGEST); index++) {
    let extraRevenue = 0;
    let costs = base.costs;
    let oneOff = 0;
    for (const a of adjustments) {
      if (index < a.startMonth) continue;
      if (a.kind === 'revenue_growth') growth *= 1 + a.value / 100;
      else if (a.kind === 'monthly_revenue') extraRevenue += a.value;
      else if (a.kind === 'monthly_cost') costs += a.value;
      else if (a.kind === 'monthly_saving') costs -= a.value;
      else if (index === a.startMonth) oneOff += a.kind === 'one_off_income' ? a.value : -a.value;
    }
    costs = Math.max(0, costs);
    const revenue = Math.max(0, Math.round(base.revenue * growth) + extraRevenue);
    const change = revenue - costs + oneOff;
    if (runwayMonths === null && cash > 0 && cash + change <= 0) {
      runwayMonths = index - 1 + cash / -change;
    }
    cash += change;
    if (!Number.isSafeInteger(cash)) break;
    if (index <= horizon) months.push({ index, cash, revenue, costs });
    else if (runwayMonths !== null) break;
  }
  return { months, runwayMonths };
}

export function formatRunway(months: number | null): string {
  if (months === null) return 'Not running out';
  if (months >= 24) return `${Math.floor(months / 12)}+ years`;
  const rounded = months.toFixed(1).replace(/\.0$/, '');
  return `${rounded} ${rounded === '1' ? 'month' : 'months'}`;
}
