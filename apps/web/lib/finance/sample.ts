import { type CategoryId, categorize } from './categories';
import { addDays, addMonths, makeDay, monthEnd, monthOf, monthsFrom } from './dates';
import type { Cents, Day, Month, Transaction, Workspace } from './types';

/** A small repeatable random generator, so the example is the same every time. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return state / 4_294_967_296;
  };
}

/**
 * A year in the life of an invented software company, ending on `end`. It has
 * something to find: a big client, a double charge, a price rise and a month
 * in which marketing got out of hand.
 */
export function sampleWorkspace(end: Day): Workspace {
  const next = random(7);
  const vary = (dollars: number, spread: number): Cents =>
    Math.round(dollars * 100 * (1 + (next() * 2 - 1) * spread));
  const transactions: Transaction[] = [];
  const months = monthsFrom(addMonths(monthOf(end), -12), monthOf(end));
  // The last month that is over, which the surprises are placed in.
  const lastFull = months.length - (monthEnd(monthOf(end)) === end ? 1 : 2);

  const add = (
    month: Month,
    day: number,
    description: string,
    amount: Cents,
    category?: CategoryId,
  ) => {
    const [y = 0, m = 1] = month.split('-').map(Number);
    const date = makeDay(y, m, day) ?? monthEnd(month);
    if (date > end) return;
    transactions.push({
      id: `sample-${transactions.length + 1}`,
      date,
      description,
      amount,
      category: category ?? categorize(description, amount),
    });
  };

  months.forEach((month, i) => {
    for (const day of [5, 12, 19, 26]) {
      add(month, day, `Stripe payout ${4100 + i * 10 + day}`, vary(1050 + i * 115, 0.08));
    }
    add(month, 3, `Halden Group invoice ${220 + i}`, 520_000);
    if (i % 2 === 0) add(month, 17, `Brightwater Studio invoice ${310 + i}`, vary(1800, 0.15));

    add(month, 15, 'Gusto payroll', -585_000);
    add(month, 28, 'Gusto payroll', -585_000);
    add(month, 8, `Upwork contractor ${7000 + i}`, -vary(2100, 0.2));
    add(month, 1, 'WeWork membership', -89_000);
    add(month, 2, `AWS EMEA ${88_120 + i * 7}`, -vary(780 + i * 52, 0.04));
    add(month, 26, 'Stripe fees', -vary(150 + i * 12, 0.05));
    add(month, 4, 'Figma subscription', -7_500);
    add(month, 6, 'Slack subscription', i >= lastFull ? -11_200 : -8_750);
    add(month, 7, 'GitHub subscription', -8_400);
    add(month, 9, 'Notion subscription', -6_000);
    add(month, 11, 'Google Workspace', -7_200);
    add(month, 21, 'Google Ads', -vary(i === lastFull ? 4650 : 2150, 0.06));
    add(month, 14, 'Hiscox insurance', -19_500);
    add(month, 24, 'Xero accounting', -7_800);
    add(month, 30, 'Bank charges', -2_500);
    if (i % 3 === 1) add(month, 18, 'Quarterly tax payment IRS', -vary(1900, 0.1));
    if (i % 4 === 2) add(month, 22, 'KLM airlines', -vary(740, 0.3));
    if (i % 3 === 0) add(month, 20, 'Coffee and lunch, Starbucks', -vary(85, 0.4));
    if (i === 2) add(month, 10, 'Seed round, Fenwick Ventures', 10_000_000);
    if (i === 6) add(month, 13, 'Apple Store laptop', -239_900);
    if (i === lastFull) add(month, 6, 'Figma subscription', -7_500);
  });

  transactions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const hired = makeDay(
    Number((months[lastFull - 4] ?? months[0] ?? '').slice(0, 4)),
    Number((months[lastFull - 4] ?? months[0] ?? '').slice(5)),
    10,
  );

  return {
    version: 1,
    isSample: true,
    company: {
      name: 'Fernway (example)',
      currency: 'USD',
      balance: { date: end, amount: 5_184_300 },
    },
    transactions,
    rules: [],
    imports: [],
    scenarios: [
      {
        id: 'sample-scenario',
        name: 'Hire a developer',
        adjustments: [
          { id: 'a1', kind: 'monthly_cost', label: 'Developer', value: 650_000, startMonth: 2 },
          { id: 'a2', kind: 'revenue_growth', label: 'Faster growth', value: 6, startMonth: 4 },
        ],
      },
    ],
    decisions: [
      {
        id: 'sample-decision',
        title: 'Spend more on Google Ads',
        reason: 'Ads bring in customers for less than partner deals do.',
        date: hired ?? addDays(end, -120),
        metric: 'revenue',
        expectedChange: 80_000,
        reviewDate: addDays(end, -10),
      },
    ],
    chat: [],
  };
}
