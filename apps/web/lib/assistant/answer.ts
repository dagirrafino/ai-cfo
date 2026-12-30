import { type CategoryId, categoryName, isCost } from '../finance/categories';
import { addDays, dayMedium, monthLong } from '../finance/dates';
import { forecast, formatRunway } from '../finance/forecast';
import { findInsights, topPayers, transactionsLink } from '../finance/insights';
import { type Ledger, spendingOf, type Summary, summarize } from '../finance/ledger';
import { merchantOf } from '../finance/merchant';
import { money, moneyExact, moneySigned, percent } from '../finance/money';
import { findRecurring } from '../finance/recurring';
import type { Cents, ChatMessage } from '../finance/types';
import { monthPeriod, namedMonths, parsePeriod, type Period } from './period';
import { categoryIn, isWhatIf, readWhatIf } from './whatif';

export type Answer = Pick<ChatMessage, 'text' | 'sources' | 'notes' | 'suggestions'>;

export const STARTERS = [
  'How long will my money last?',
  'Where did my money go last month?',
  'What if I hire someone for $5,000 a month?',
  'Is anything unusual?',
];

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const list = (items: string[]) =>
  items.length < 2
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/**
 * Answers a question from the ledger alone, with fixed rules and no language
 * model. Every figure is computed here, so none can be made up.
 */
export function answer(question: string, ledger: Ledger, currency: string): Answer {
  const { overview, range, transactions, months } = ledger;
  if (!overview || !range) {
    return {
      text: 'There is no data to answer from yet. Import a bank statement first, and I can tell you where you stand.',
      sources: [{ label: 'Import a statement', href: '/import' }],
    };
  }

  const q = question.toLowerCase();
  const show = (cents: Cents) => money(cents, currency);
  const strong = (text: string) => `**${text}**`;
  const amount = (cents: Cents) => strong(show(cents));
  const has = (pattern: RegExp) => pattern.test(q);
  const asked = parsePeriod(question, range);
  const lastFull = [...months].reverse().find((m) => m.complete);
  const period: Period =
    asked ??
    (lastFull
      ? monthPeriod(lastFull.month, range.end)
      : { ...range, label: `the period since ${dayMedium(range.start)}` });
  const inPeriod = period.label.startsWith('the ')
    ? `over ${period.label}`
    : /^\w+ \d{4} to /.test(period.label)
      ? `from ${period.label}`
      : `in ${period.label}`;

  const source = (
    label: string,
    params: Record<string, string> = {},
    p: { start: string; end: string } = period,
  ) => ({
    label,
    href: transactionsLink({ ...params, from: p.start, to: p.end }),
  });
  const basisSource = source(
    'Transactions behind this average',
    {},
    { start: overview.basisStart, end: overview.basisEnd },
  );
  const basisNote = `Monthly figures are the ${overview.basis}.`.replace(
    'the estimate',
    'an estimate',
  );
  const excludedNote = 'Funding and transfers between your own accounts are left out.';
  const needsBalance: Answer = {
    text: `You spend ${amount(overview.costs)} and earn ${amount(overview.revenue)} in an average month. To say how long your money lasts I also need your current bank balance.`,
    sources: [{ label: 'Add your balance', href: '/settings' }, basisSource],
    notes: [basisNote],
  };

  if (period.end < range.start || period.start > range.end) {
    return {
      text: `There is no data for ${period.label}. Your transactions run from ${dayMedium(range.start)} to ${dayMedium(range.end)}.`,
      sources: [{ label: 'Import another statement', href: '/import' }],
    };
  }

  // What if

  if (isWhatIf(q)) {
    if (overview.cash === null) return needsBalance;
    const read = readWhatIf(question, ledger);
    if (read && 'missing' in read) {
      return {
        text: `I can work that out, but I'm missing ${read.missing}.`,
        suggestions: [
          'What if I hire someone for $5,000 a month?',
          'What if I cut marketing by 50%?',
        ],
      };
    }
    if (read) {
      const { adjustment: a, assumption } = read;
      const base = { cash: overview.cash, revenue: overview.revenue, costs: overview.costs };
      const now = forecast(base, [], 12);
      const then = forecast(base, [a], 12);
      const cashNow = now.months[12]?.cash ?? 0;
      const cashThen = then.months[12]?.cash ?? 0;
      const size =
        a.kind === 'revenue_growth'
          ? `Revenue changing by ${a.value}% a month`
          : a.kind === 'one_off_cost'
            ? `Paying ${show(a.value)} once`
            : a.kind === 'one_off_income'
              ? `Raising ${show(a.value)}`
              : a.kind === 'monthly_saving'
                ? `Spending ${show(a.value)} less a month`
                : a.kind === 'monthly_revenue'
                  ? a.value < 0
                    ? `Earning ${show(-a.value)} less a month`
                    : `Earning ${show(a.value)} more a month`
                  : `Spending ${show(a.value)} more a month`;
      const runwayText = (m: number | null) =>
        m === null
          ? 'money that does not run out within ten years'
          : `${formatRunway(m)} of runway`;
      const same = runwayText(now.runwayMonths) === runwayText(then.runwayMonths);
      const verdict =
        then.runwayMonths !== null && then.runwayMonths < 6
          ? ' That is under six months, which leaves little room if something goes wrong.'
          : '';
      return {
        text: `${size} ${same ? `leaves you with ${strong(runwayText(then.runwayMonths))}, the same as now` : `takes you from ${runwayText(now.runwayMonths)} to ${strong(runwayText(then.runwayMonths))}`}. After twelve months you would have ${amount(cashThen)} instead of ${show(cashNow)}.${verdict}`,
        sources: [{ label: 'Build this as a scenario', href: '/scenarios' }, basisSource],
        notes: [basisNote, ...(assumption ? [assumption] : [])],
        suggestions: ['How long will my money last?', 'What are my biggest costs?'],
      };
    }
  }

  // Position

  if (
    has(
      /\brunway\b|how long (?:will|can|do|does|have|until|before)|run(?:ning)? out|\bsurvive\b|money last/,
    )
  ) {
    if (overview.runwayState === 'unknown') return needsBalance;
    const { cash, zeroDay } = overview;
    if (overview.runwayState === 'empty') {
      return {
        text: `Your balance is ${amount(cash ?? 0)}, so there is no runway left.`,
        sources: [basisSource],
      };
    }
    if (overview.runwayState === 'profitable') {
      return {
        text: `You are not running out. You earn ${amount(overview.net)} more than you spend in an average month, and have ${amount(cash ?? 0)} in the bank.`,
        sources: [basisSource],
        notes: [basisNote, excludedNote],
        suggestions: ['What if revenue falls by 30%?', 'What are my biggest costs?'],
      };
    }
    return {
      text: `You have ${strong(formatRunway(overview.runwayMonths))} of runway. There is ${amount(cash ?? 0)} in the bank and you lose ${amount(-overview.net)} in an average month${zeroDay ? `, so the money lasts until about ${dayMedium(zeroDay)}` : ''}.`,
      sources: [basisSource],
      notes: [basisNote, excludedNote, 'Assumes income and costs stay as they are.'],
      suggestions: [
        'What if I cut marketing by 50%?',
        'What are my biggest costs?',
        'Is anything unusual?',
      ],
    };
  }

  if (
    has(/\bcash\b|\bbalance\b|in the bank|how much (?:money )?do (?:i|we) have/) &&
    !has(/cash ?flow/)
  ) {
    if (overview.cash === null) return needsBalance;
    const day = asked ? period.end : range.end;
    const then = ledger.cashAt(day) ?? 0;
    const monthAgo = ledger.cashAt(addDays(day, -30)) ?? 0;
    return {
      text: `You ${day === range.end ? 'have' : 'had'} ${amount(then)} in the bank on ${dayMedium(day)}, ${then === monthAgo ? 'the same as' : `${show(Math.abs(then - monthAgo))} ${then > monthAgo ? 'more' : 'less'} than`} thirty days before.`,
      sources: [source('Last 30 days', {}, { start: addDays(day, -29), end: day })],
      suggestions: ['How long will my money last?'],
    };
  }

  // Patterns

  if (has(/\bsubscriptions?\b|\brecurring\b|\bfixed costs?\b|\bcoming up\b|\bupcoming\b/)) {
    const costs = findRecurring(transactions).filter((r) => r.amount < 0);
    if (!costs.length)
      return {
        text: 'I see no payments that come back at a steady rhythm. It takes at least three months of data to spot them.',
      };
    const subscriptions = has(/\bsubscriptions?\b/)
      ? costs.filter((r) => r.category !== 'payroll' && r.category !== 'taxes')
      : costs;
    const total = subscriptions.reduce((sum, r) => sum - r.monthly, 0);
    return {
      text: `${plural(subscriptions.length, 'payment')} come back regularly, together ${amount(total)} a month or ${show(total * 12)} a year. The largest are ${list(subscriptions.slice(0, 4).map((r) => `${r.merchant} (${moneyExact(-r.amount, currency)} a ${r.every})`))}.`,
      sources: [{ label: 'See all regular payments', href: '/cash-flow' }],
      suggestions: ['Is anything unusual?', 'What are my biggest costs?'],
    };
  }

  if (
    has(
      /\bunusual\b|\bstrange\b|\bwrong\b|\battention\b|\bworr(?:y|ied)\b|\brisks?\b|\banomal|\bduplicate|\btwice\b|\bshould i (?:know|do)\b|\bproblems?\b|\badvice\b|\bhealthy?\b|\bhow (?:am i|are we) doing\b/,
    )
  ) {
    const insights = findInsights(ledger, currency);
    if (!insights.length)
      return {
        text: 'Nothing stands out. Your costs, revenue and regular payments look like they usually do.',
      };
    return {
      text: insights
        .slice(0, 4)
        .map((i) => `${strong(i.title)}. ${i.detail}`)
        .join('\n'),
      sources: insights
        .slice(0, 4)
        .filter((i) => i.href.startsWith('/transactions'))
        .map((i) => ({ label: i.title, href: i.href })),
      suggestions: ['How long will my money last?', 'What subscriptions do I pay for?'],
    };
  }

  if (has(/\b(?:customers?|clients?|payers?)\b|who pays/)) {
    const p = asked ?? {
      start: addDays(range.end, -89),
      end: range.end,
      label: `the 90 days to ${dayMedium(range.end)}`,
    };
    const payers = topPayers(transactions, p.start, p.end);
    const total = payers.reduce((sum, x) => sum + x.amount, 0);
    const [first] = payers;
    if (!first) return { text: `I see no revenue in ${p.label}.` };
    return {
      text: `${strong(first.name)} brings in the most: ${amount(first.amount)} over ${p.label}, ${percent(first.amount / total)} of revenue.${payers.length > 1 ? ` Then come ${list(payers.slice(1, 4).map((x) => `${x.name} (${show(x.amount)})`))}.` : ''}`,
      sources: [source(first.name, { q: first.name }, p)],
      notes: ['Payouts from a payment processor hold payments from many customers.'],
    };
  }

  // Comparisons

  if (
    has(
      /\bcompare|\bvs\b|\bversus\b|\bwhy\b|\bchanged?\b|\bdifferen(?:t|ce)\b|\bthan (?:last|the)\b|\bup or down\b/,
    )
  ) {
    const named = namedMonths(q, range.end);
    const full = months.filter((m) => m.complete);
    const b =
      named.length > 1
        ? named.sort()[named.length - 1]
        : (named[0] ?? full[full.length - 1]?.month);
    const a = named.length > 1 ? named[0] : full.filter((m) => m.month < (b ?? '')).pop()?.month;
    const before = months.find((m) => m.month === a);
    const after = months.find((m) => m.month === b);
    if (!before || !after) return { text: 'I need at least two full months of data to compare.' };
    const ids = new Set([
      ...Object.keys(before.byCategory),
      ...Object.keys(after.byCategory),
    ] as CategoryId[]);
    const changes = [...ids]
      .filter(isCost)
      .map((id) => ({ id, change: (before.byCategory[id] ?? 0) - (after.byCategory[id] ?? 0) }))
      .filter((c) => Math.abs(c.change) >= 100)
      .sort((x, y) => Math.abs(y.change) - Math.abs(x.change))
      .slice(0, 3);
    const moved = (from: Cents, to: Cents) =>
      from === to
        ? `stayed at ${amount(to)}`
        : `went from ${show(from)} to ${amount(to)} (${moneySigned(to - from, currency)})`;
    return {
      text: `From ${monthLong(before.month)} to ${monthLong(after.month)}, revenue ${moved(before.revenue, after.revenue)} and costs ${moved(before.costs, after.costs)}.${changes.length ? ` The biggest cost changes: ${list(changes.map((c) => `${categoryName(c.id).toLowerCase()} ${moneySigned(c.change, currency)}`))}.` : ''}`,
      sources: [
        source(monthLong(before.month), {}, before),
        source(monthLong(after.month), {}, after),
      ],
      ...(after.complete ? {} : { notes: [`${monthLong(after.month)} is not complete yet.`] }),
    };
  }

  const s: Summary = summarize(transactions, period.start, period.end);
  const partial =
    period.month && !months.find((m) => m.month === period.month)?.complete
      ? [`${period.label} is not covered completely.`]
      : [];

  // One company, by name

  const merchant = findMerchant(question, ledger);
  if (
    merchant &&
    !(
      categoryIn(question) &&
      has(/\bspend|\bspent|\bcosts?\b/) &&
      !has(new RegExp(`\\b(?:on|to|from|at) ${merchant.toLowerCase().split(' ')[0]}`))
    )
  ) {
    const window = asked ?? { ...range, label: `the whole period since ${dayMedium(range.start)}` };
    const matches = transactions.filter(
      (t) =>
        t.date >= window.start && t.date <= window.end && merchantOf(t.description) === merchant,
    );
    const total = matches.reduce((sum, t) => sum + t.amount, 0);
    const latest = matches[matches.length - 1];
    if (!latest) return { text: `I see nothing from or to ${merchant} in ${window.label}.` };
    return {
      text: `${total < 0 ? 'You paid' : 'You received'} ${amount(Math.abs(total))} ${total < 0 ? 'to' : 'from'} ${merchant} over ${window.label.replace(/^(\w+ \d{4})$/, '$1')}, in ${plural(matches.length, 'transaction')}. The latest was ${moneyExact(Math.abs(latest.amount), currency)} on ${dayMedium(latest.date)}.`,
      sources: [source(merchant, { q: merchant }, window)],
    };
  }

  // Results over a period

  if (has(/\bburn(?:ing)?\b|\blos(?:e|ing)\b/) && !asked) {
    return {
      text:
        overview.net < 0
          ? `You burn ${amount(-overview.net)} in an average month: ${show(overview.costs)} goes out and ${show(overview.revenue)} comes in.`
          : `You are not burning money. An average month brings in ${show(overview.revenue)} and costs ${show(overview.costs)}, which leaves ${amount(overview.net)}.`,
      sources: [basisSource],
      notes: [basisNote, excludedNote],
      suggestions: ['What are my biggest costs?', 'How long will my money last?'],
    };
  }

  if (
    has(
      /\bprofit(?:able|s)?\b|\bmargin\b|\bnet\b|\bburn\b|\bbreak ?even\b|\bmake money\b|\blos(?:e|ing|s)\b|\bp&l\b/,
    )
  ) {
    return {
      text:
        s.net >= 0
          ? `You made ${amount(s.net)} ${inPeriod}: ${show(s.revenue)} came in and ${show(s.costs)} went out.${s.revenue > 0 ? ` That is ${percent(s.net / s.revenue)} of revenue.` : ''}`
          : `You lost ${amount(-s.net)} ${inPeriod}: ${show(s.revenue)} came in and ${show(s.costs)} went out.`,
      sources: [source(`Transactions ${inPeriod}`)],
      notes: [excludedNote, ...partial],
      suggestions: ['What are my biggest costs?', 'What changed since the month before?'],
    };
  }

  const category = categoryIn(question);
  if (category && isCost(category)) {
    const total = -(s.byCategory[category] ?? 0);
    const matches = transactions.filter(
      (t) => t.category === category && t.date >= period.start && t.date <= period.end,
    );
    if (!matches.length)
      return {
        text: `You spent nothing on ${categoryName(category).toLowerCase()} ${inPeriod}.`,
        notes: partial,
      };
    const biggest = [...matches].sort((a, b) => a.amount - b.amount)[0];
    return {
      text: `You spent ${amount(total)} on ${categoryName(category).toLowerCase()} ${inPeriod}, ${s.costs > 0 ? `${percent(total / s.costs)} of all costs` : `in ${plural(matches.length, 'payment')}`}.${biggest && matches.length > 1 ? ` The largest payment was ${moneyExact(-biggest.amount, currency)} to ${merchantOf(biggest.description)}.` : ''}`,
      sources: [source(plural(matches.length, 'payment'), { category })],
      notes: partial,
      suggestions: [
        `What if I cut ${categoryName(category).toLowerCase()} by 50%?`,
        'What are my biggest costs?',
      ],
    };
  }

  if (
    has(
      /\bspen[dt]|\bspending\b|\bcosts?\b|\bexpens|\bmoney go\b|\bgo(?:es|ing)? out\b|\bbills?\b|\bpay for\b/,
    )
  ) {
    const top = spendingOf(s);
    if (!top.length) return { text: `You spent nothing ${inPeriod}.`, notes: partial };
    return {
      text: `You spent ${amount(s.costs)} ${inPeriod}. Most went to ${list(top.slice(0, 4).map((c) => `${categoryName(c.category).toLowerCase()} (${show(c.amount)})`))}.`,
      sources: [
        source(`Transactions ${inPeriod}`),
        ...(top[0] ? [source(categoryName(top[0].category), { category: top[0].category })] : []),
      ],
      notes: [excludedNote, ...partial],
      suggestions: ['What subscriptions do I pay for?', 'What changed since the month before?'],
    };
  }

  if (
    has(/\brevenue\b|\bsales\b|\bincome\b|\bearn|\bmrr\b|\bcom(?:e|ing) in\b|\bturnover\b|\bgrow/)
  ) {
    const index = period.month ? months.findIndex((m) => m.month === period.month) : -1;
    const before = index > 0 ? months[index - 1] : undefined;
    const change =
      before?.complete && before.revenue > 0 && !partial.length
        ? s.revenue / before.revenue - 1
        : null;
    return {
      text: `You earned ${amount(s.revenue)} ${inPeriod}${change === null ? '' : change === 0 ? ', the same as the month before' : `, ${percent(Math.abs(change))} ${change > 0 ? 'more' : 'less'} than the month before`}.${s.funding > 0 ? ` Another ${show(s.funding)} came in as funding, which is not revenue.` : ''}`,
      sources: [source(`Transactions ${inPeriod}`)],
      notes: partial,
      suggestions: ['Who are my biggest customers?', 'Am I profitable?'],
    };
  }

  if (asked) {
    return {
      text: `${period.label.charAt(0).toUpperCase()}${period.label.slice(1)}: ${amount(s.revenue)} came in, ${amount(s.costs)} went out, which leaves ${amount(s.net)}.`,
      sources: [source(`Transactions ${inPeriod}`)],
      notes: [excludedNote, ...partial],
    };
  }

  return {
    text: 'I did not understand that one. I can answer questions about runway, cash, revenue, costs, customers and subscriptions, compare months, and work out what a hire or a cut would do.',
    suggestions: STARTERS,
  };
}

/** The best-known company whose name appears in the question. */
function findMerchant(question: string, ledger: Ledger): string | null {
  const q = ` ${question.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ')} `;
  const counts = new Map<string, number>();
  for (const t of ledger.transactions) {
    const name = merchantOf(t.description);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const common =
    /^(?:the|bank|service|monthly|quarterly|google|office|invoice|coffee|apple|membership|other|cash|payroll|software|marketing)$/;
  let best: { name: string; score: number } | null = null;
  for (const [name, count] of counts) {
    const lower = name.toLowerCase();
    const first = lower.split(' ')[0] ?? '';
    const whole = q.includes(` ${lower} `);
    const partial = first.length >= 3 && !common.test(first) && q.includes(` ${first} `);
    const twoWords =
      lower.split(' ').length > 2 && q.includes(` ${lower.split(' ').slice(0, 2).join(' ')} `);
    if (!whole && !partial && !twoWords) continue;
    const score = (whole || twoWords ? 1000 : 0) + count;
    if (!best || score > best.score) best = { name, score };
  }
  return best?.name ?? null;
}
