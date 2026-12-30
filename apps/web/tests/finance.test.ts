import { describe, expect, it } from 'vitest';
import { type CategoryId, categorize } from '@/lib/finance/categories';
import { addDays, addMonths, daysBetween, monthEnd } from '@/lib/finance/dates';
import { checkDecision } from '@/lib/finance/decisions';
import { forecast, formatRunway } from '@/lib/finance/forecast';
import { findDuplicates, findInsights } from '@/lib/finance/insights';
import { buildLedger, linesOf, spendingOf, summarize } from '@/lib/finance/ledger';
import { merchantOf } from '@/lib/finance/merchant';
import { money, moneyCompact, moneyExact, moneySigned, parseMoney } from '@/lib/finance/money';
import { findRecurring } from '@/lib/finance/recurring';
import type { Adjustment, Transaction } from '@/lib/finance/types';

let n = 0;
const t = (
  date: string,
  amount: number,
  category: CategoryId,
  description = category as string,
): Transaction => ({
  id: String(++n),
  date,
  amount,
  category,
  description,
});

/** Three full months: revenue 1,000, costs 3,000, plus money that is neither. */
const three = ['2026-01', '2026-02', '2026-03'].flatMap((m) => [
  t(`${m}-01`, 100_000, 'sales'),
  t(`${m}-15`, -200_000, 'payroll'),
  t(`${m}-28`, -100_000, 'software'),
  t(`${m}-20`, -50_000, 'transfer'),
]);
three.push(t('2026-02-10', 5_000_000, 'funding'), t('2026-03-31', 0, 'sales'));

describe('dates', () => {
  it('crosses years and leap days', () => {
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2025-12', 13)).toBe('2027-01');
    expect(monthEnd('2028-02')).toBe('2028-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
  });
});

describe('money', () => {
  it('formats', () => {
    expect(money(1234567, 'USD')).toBe('$12,346');
    expect(moneyExact(-1234567, 'EUR')).toBe('-€12,345.67');
    expect(moneyExact(150000000, 'IDR')).toMatch(/1,500,000$/);
    expect(moneyCompact(1234567, 'USD')).toBe('$12.3K');
    expect(moneySigned(-40, 'USD')).toBe('$0');
    expect(moneySigned(120000, 'USD')).toBe('+$1,200');
  });
  it.each([
    ['1,250.50', 125050],
    ['1.250,50', 125050],
    ['12,5', 1250],
    ['1,250', 125000],
    ['1.250.000', 125000000],
    ['$ 80', 8000],
    ['-80', -8000],
    ['0', 0],
    ['1,234,567.89', 123456789],
    ['', null],
    ['abc', null],
    ['1-2', null],
  ])('reads %j as typed', (text, expected) => expect(parseMoney(text)).toBe(expected));
});

describe('categorize', () => {
  it.each([
    ['AWS EMEA 8123', -100, 'hosting'],
    ['Gusto payroll', -100, 'payroll'],
    ['Stripe payout', 100, 'sales'],
    ['Stripe fees', -100, 'payment_fees'],
    ['Seed round', 100, 'funding'],
    ['BELASTINGDIENST', -100, 'taxes'],
    ['Something else', -100, 'other_expense'],
    ['Something else', 100, 'sales'],
    ['Lawn care', -100, 'other_expense'],
    ['Transfer to savings', -100, 'transfer'],
  ] as const)('puts %s (%i) in %s', (text, amount, expected) =>
    expect(categorize(text, amount)).toBe(expected),
  );
  it('lets a personal rule win', () => {
    expect(
      categorize('AWS EMEA', -100, [{ id: '1', contains: 'aws', category: 'materials' }]),
    ).toBe('materials');
  });
});

describe('merchantOf', () => {
  it('ignores reference numbers', () => {
    expect(merchantOf('AWS EMEA 8123')).toBe(merchantOf('AWS EMEA 9044'));
    expect(merchantOf('POS PURCHASE STARBUCKS #1234')).toBe('Starbucks');
    expect(merchantOf('12345')).toBe('12345');
  });
});

describe('ledger', () => {
  const ledger = buildLedger(three, { date: '2026-03-31', amount: 1_000_000 });
  it('leaves funding and transfers out of revenue, costs and burn', () => {
    expect(ledger.overview).toMatchObject({ revenue: 100_000, costs: 300_000, net: -200_000 });
    expect(ledger.months[1]).toMatchObject({ funding: 5_000_000, net: -200_000, complete: true });
  });
  it('gives the runway and the day the money is gone', () => {
    expect(ledger.overview?.runwayMonths).toBe(5);
    expect(ledger.overview?.runwayState).toBe('burning');
    expect(ledger.overview?.zeroDay).toBe('2026-08-30');
  });
  it('works out earlier balances from the known one', () => {
    expect(ledger.cashAt('2026-03-31')).toBe(1_000_000);
    expect(ledger.cashAt('2026-02-28')).toBe(1_250_000);
    const total = three.reduce((s, x) => s + x.amount, 0);
    expect(ledger.cashAt('2025-12-31')).toBe(1_000_000 - total);
  });
  it('counts on from a balance in the middle of the data', () => {
    expect(buildLedger(three, { date: '2026-02-28', amount: 1_250_000 }).cashAt('2026-03-31')).toBe(
      1_000_000,
    );
  });
  it('knows no runway without a balance, and none is needed with a profit', () => {
    expect(buildLedger(three, null).overview?.runwayState).toBe('unknown');
    const profit = buildLedger([t('2026-01-01', 500, 'sales'), t('2026-01-31', -100, 'office')], {
      date: '2026-01-31',
      amount: 1,
    });
    expect(profit.overview).toMatchObject({ runwayState: 'profitable', runwayMonths: null });
    expect(buildLedger(three, { date: '2026-03-31', amount: -5 }).overview?.runwayState).toBe(
      'empty',
    );
  });
  it('leaves an unfinished month out of the averages', () => {
    const more = buildLedger([...three, t('2026-04-02', -9_000_000, 'office')], null);
    expect(more.months[3]?.complete).toBe(false);
    expect(more.overview?.costs).toBe(300_000);
  });
  it('scales a short period to a month', () => {
    const short = buildLedger(
      [t('2026-05-10', -10_000, 'office'), t('2026-05-19', -10_000, 'office')],
      null,
    );
    expect(short.overview?.costs).toBe(Math.round(20_000 * (30.4375 / 10)));
    expect(short.overview?.basis).toBe('estimate from 10 days of data');
  });
  it('is empty without transactions', () => {
    expect(buildLedger([], null)).toMatchObject({ range: null, overview: null, months: [] });
  });
  it('adds up: lines, spending and summary agree', () => {
    const s = summarize(three, '2026-01-01', '2026-03-31');
    expect(spendingOf(s).reduce((x, c) => x + c.amount, 0)).toBe(s.costs);
    expect(linesOf(ledger.months, 'operating').reduce((x, l) => x + l.total, 0)).toBe(-s.costs);
    expect(s.moneyIn - s.moneyOut).toBe(three.reduce((x, y) => x + y.amount, 0));
  });
});

describe('forecast', () => {
  const base = { cash: 1_000_000, revenue: 100_000, costs: 300_000 };
  const a = (kind: Adjustment['kind'], value: number, startMonth = 1): Adjustment => ({
    id: 'x',
    label: '',
    kind,
    value,
    startMonth,
  });
  it('matches the simple runway when nothing changes', () => {
    expect(forecast(base, [], 12).runwayMonths).toBe(5);
    expect(forecast(base, [], 12).months).toHaveLength(13);
  });
  it('applies each kind of change', () => {
    expect(forecast(base, [a('monthly_cost', 200_000)], 12).runwayMonths).toBe(2.5);
    expect(forecast(base, [a('monthly_saving', 100_000)], 12).runwayMonths).toBe(10);
    expect(forecast(base, [a('monthly_revenue', 200_000)], 12).runwayMonths).toBeNull();
    expect(forecast(base, [a('one_off_income', 400_000, 2)], 12).runwayMonths).toBe(7);
    expect(forecast(base, [a('one_off_cost', 400_000, 2)], 12).runwayMonths).toBe(3);
    expect(forecast(base, [a('revenue_growth', 10)], 12).months[2]?.revenue).toBe(121_000);
  });
  it('waits until a change starts', () => {
    const f = forecast(base, [a('monthly_cost', 100_000, 3)], 12);
    expect(f.months.slice(1, 4).map((m) => m.costs)).toEqual([300_000, 300_000, 400_000]);
  });
  it('never goes below zero revenue or costs, or past safe numbers', () => {
    const f = forecast(base, [a('monthly_revenue', -900_000), a('monthly_saving', 900_000)], 3);
    expect(f.months[1]).toMatchObject({ revenue: 0, costs: 0 });
    expect(() => forecast(base, [a('revenue_growth', 500)], 60)).not.toThrow();
  });
  it('writes runway', () => {
    expect([null, 1, 5.25, 30].map(formatRunway)).toEqual([
      'Not running out',
      '1 month',
      '5.3 months',
      '2+ years',
    ]);
  });
});

describe('patterns', () => {
  const monthly = ['2026-01-05', '2026-02-05', '2026-03-05', '2026-04-06'].map((d, i) =>
    t(d, i === 3 ? -1_500 : -1_000, 'software', 'Figma'),
  );
  it('finds regular payments', () => {
    expect(findRecurring(monthly)).toMatchObject([
      {
        merchant: 'Figma',
        every: 'month',
        amount: -1_500,
        previousAmount: -1_000,
        next: '2026-05-06',
      },
    ]);
  });
  it('drops a series that has stopped, and irregular ones', () => {
    expect(findRecurring([...monthly, t('2026-07-01', -1, 'office', 'Rent')])).toEqual([]);
    expect(
      findRecurring([
        t('2026-01-01', -5, 'office', 'X'),
        t('2026-01-04', -500, 'office', 'X'),
        t('2026-03-01', -50, 'office', 'X'),
      ]),
    ).toEqual([]);
  });
  it('finds double charges but not monthly ones', () => {
    const d = findDuplicates(
      [...monthly, t('2026-04-07', -1_500, 'software', 'Figma')],
      '2026-01-01',
    );
    expect(d).toEqual([
      { merchant: 'Figma', amount: 1_500, first: '2026-04-06', second: '2026-04-07' },
    ]);
  });
  it('puts the most urgent first', () => {
    const ledger = buildLedger(three, { date: '2026-03-31', amount: 1_000_000 });
    expect(findInsights(ledger, 'USD')[0]).toMatchObject({ id: 'runway', severity: 'critical' });
    expect(findInsights(buildLedger([], null), 'USD')).toEqual([]);
  });
});

describe('checkDecision', () => {
  const months = ['2026-01', '2026-02', '2026-03', '2026-04']
    .flatMap((m, i) => [
      t(`${m}-01`, i < 2 ? 100_000 : 200_000, 'sales'),
      t(`${m}-30`, -50_000, 'office'),
    ])
    .map((x) => (x.date === '2026-02-30' ? { ...x, date: '2026-02-28' } : x));
  const decision = {
    id: 'd',
    title: '',
    reason: '',
    date: '2026-02-10',
    metric: 'revenue' as const,
    expectedChange: 100_000,
    reviewDate: '2026-05-01',
  };
  const ledger = buildLedger(months, null);
  it('compares the months before and after', () => {
    expect(checkDecision(decision, ledger)).toMatchObject({
      before: 100_000,
      after: 200_000,
      change: 100_000,
      months: 2,
      verdict: 'as_expected',
    });
    expect(checkDecision({ ...decision, expectedChange: 300_000 }, ledger)?.verdict).toBe('worse');
    expect(
      checkDecision({ ...decision, metric: 'costs', expectedChange: 50_000 }, ledger)?.verdict,
    ).toBe('better');
  });
  it('waits for a full month on both sides', () => {
    expect(checkDecision({ ...decision, date: '2026-04-10' }, ledger)).toBeNull();
  });
});
