'use client';

import { useMemo } from 'react';
import {
  addDays,
  addMonths,
  dayMedium,
  daysBetween,
  monthOf,
  monthShort,
  monthStart,
} from '@/lib/finance/dates';
import { type Forecast, forecast, formatRunway } from '@/lib/finance/forecast';
import { AVERAGE_MONTH, dailyCash, type Ledger } from '@/lib/finance/ledger';
import { money, moneyCompact } from '@/lib/finance/money';
import { type Line, LineChart } from './line-chart';

const afterMonths = (day: string, n: number) => addDays(day, Math.round(n * AVERAGE_MONTH));

/** Points of a forecast, ending on the day the money is gone. */
function pointsOf(f: Forecast, end: string, origin: string) {
  const points: { x: number; y: number }[] = [];
  for (const m of f.months) {
    if (f.runwayMonths !== null && m.index >= f.runwayMonths) {
      points.push({ x: daysBetween(origin, afterMonths(end, f.runwayMonths)), y: 0 });
      break;
    }
    points.push({ x: daysBetween(origin, afterMonths(end, m.index)), y: m.cash });
  }
  return points;
}

/** The balance so far and where it is heading, with or without a scenario. */
export function CashChart({
  ledger,
  currency,
  scenario,
  history = 183,
  horizon = 12,
  height,
}: {
  ledger: Ledger;
  currency: string;
  scenario?: { name: string; result: Forecast };
  history?: number;
  horizon?: number;
  height?: number;
}) {
  const chart = useMemo(() => {
    const { overview, range } = ledger;
    if (!overview || !range || overview.cash === null) return null;
    const earliest = addDays(range.end, -history);
    const start = earliest > range.start ? earliest : range.start;
    const past = dailyCash(ledger, start, range.end);
    const base = forecast(
      { cash: overview.cash, revenue: overview.revenue, costs: overview.costs },
      [],
      horizon,
    );
    const lines: Line[] = [
      {
        name: 'Balance',
        color: 'in',
        area: true,
        points: past.map((p, i) => ({ x: i, y: p.cash })),
      },
      {
        name: scenario ? 'As things are' : 'Forecast',
        color: scenario ? 'base' : 'in',
        dashed: true,
        points: pointsOf(base, range.end, start),
      },
    ];
    if (scenario) {
      lines.push({
        name: scenario.name,
        color: 'out',
        points: pointsOf(scenario.result, range.end, start),
      });
    }
    const last = Math.max(...lines.flatMap((l) => l.points.map((p) => p.x)));
    const days = Math.max(last, 1);
    const step = Math.max(1, Math.ceil(days / AVERAGE_MONTH / 7));
    const ticksX: number[] = [];
    for (
      let m = addMonths(monthOf(start), 1);
      daysBetween(start, monthStart(m)) < last - days * 0.03;
      m = addMonths(m, step)
    ) {
      ticksX.push(daysBetween(start, monthStart(m)));
    }
    const future = scenario ? scenario.result.runwayMonths : base.runwayMonths;
    return {
      start,
      lines,
      ticksX,
      today: daysBetween(start, range.end),
      summary: `The balance was ${money(past[0]?.cash ?? 0, currency)} on ${dayMedium(start)} and is ${money(overview.cash, currency)} on ${dayMedium(range.end)}. Forecast: ${formatRunway(future).toLowerCase()}${future === null ? '' : ' left'}.`,
    };
  }, [ledger, scenario, history, horizon, currency]);

  if (!chart) return null;
  const dayAt = (x: number) => addDays(chart.start, x);
  return (
    <LineChart
      lines={chart.lines}
      height={height}
      summary={chart.summary}
      formatX={(x) => dayMedium(dayAt(x))}
      formatTick={(x) => monthShort(monthOf(dayAt(x)))}
      formatY={(y) => money(y, currency)}
      formatAxis={axis(currency)}
      ticksX={chart.ticksX}
      marker={{ x: chart.today, label: 'Now' }}
      legend
    />
  );
}

const formats = new Map<string, (cents: number) => string>();
/** One function per currency, so that charts are not measured again on each move. */
export function axis(currency: string) {
  const known = formats.get(currency);
  if (known) return known;
  const format = (cents: number) => moneyCompact(cents, currency);
  formats.set(currency, format);
  return format;
}
