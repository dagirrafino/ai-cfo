import { afterEach, describe, expect, it, vi } from 'vitest';
import { answer, STARTERS } from '@/lib/assistant/answer';
import { askModel } from '@/lib/assistant/model';
import { parsePeriod } from '@/lib/assistant/period';
import { runTool, TOOLS } from '@/lib/assistant/tools';
import { collectNumbers, untraceable } from '@/lib/assistant/verify';
import { amountIn } from '@/lib/assistant/whatif';
import { buildLedger, summarize } from '@/lib/finance/ledger';
import { money } from '@/lib/finance/money';
import { sampleWorkspace } from '@/lib/finance/sample';

const sample = sampleWorkspace('2026-12-18');
const ledger = buildLedger(sample.transactions, sample.company.balance);
const ask = (q: string) => answer(q, ledger, 'USD');
const november = summarize(ledger.transactions, '2026-11-01', '2026-11-30');
const show = (cents: number) => money(cents, 'USD');

describe('periods', () => {
  const range = { start: '2025-12-01', end: '2026-12-18' };
  it.each([
    ['spend last month', '2026-11-01', '2026-11-30'],
    ['spend this month', '2026-12-01', '2026-12-18'],
    ['spend in October', '2026-10-01', '2026-10-31'],
    ['spend in december 2025', '2025-12-01', '2025-12-31'],
    ['last 3 months', '2026-09-01', '2026-11-30'],
    ['last 30 days', '2026-11-19', '2026-12-18'],
    ['last quarter', '2026-07-01', '2026-09-30'],
    ['this quarter', '2026-10-01', '2026-12-18'],
    ['this year', '2026-01-01', '2026-12-18'],
    ['since march', '2026-03-01', '2026-12-18'],
    ['in may', '2026-05-01', '2026-05-31'],
  ])('reads %j', (q, start, end) => expect(parsePeriod(q, range)).toMatchObject({ start, end }));
  it('does not take the verb may for a month', () => {
    expect(parsePeriod('may i hire someone', range)).toBeNull();
  });
  it('goes to the year before in January', () => {
    expect(parsePeriod('last quarter', { start: '2025-01-01', end: '2026-01-20' })).toMatchObject({
      start: '2025-10-01',
      end: '2025-12-31',
    });
  });
});

describe('amounts in questions', () => {
  it.each([
    ['hire for $5,000 a month', 500_000, 'month'],
    ['hire at 60k per year', 6_000_000, 'year'],
    ['raise 1.2m', 120_000_000, null],
    ['hire 2 people for 4000 monthly', 400_000, 'month'],
    ['spend $300 once', 30_000, 'once'],
  ])('reads %j', (q, cents, per) => expect(amountIn(q)).toEqual({ cents, per }));
  it('does not take a percentage for money', () => expect(amountIn('cut it by 20%')).toBeNull());
});

describe('answers', () => {
  it.each([
    ['How long will my money last?', /runway/],
    ['How much cash do I have?', /\$51,843.*Dec 17, 2026/],
    ['What subscriptions do I pay for?', /come back regularly/],
    ['Is anything unusual?', /Figma may have charged you twice/],
    ['Who are my biggest customers?', /Stripe|Halden/],
    ['How much did I pay Halden Group?', /Halden Group/],
    ['How much did I spend on AWS last month?', /AWS EMEA|hosting/i],
    ['What if I cut marketing by 50%?', /less a month/],
    ['What if we lost $3,000 a month in sales?', /Earning .* less a month/],
    ['What if sales grow 5% a month?', /changing by 5% a month/],
    ['What if I raise $200k?', /Raising \$200,000/],
    ['What if revenue drops 20%?', /Earning .* less a month/],
    ['Can I afford a $10,000 laptop order?', /Paying \$10,000 once/],
    ['What if I hire someone?', /missing/],
    ['Compare October and November', /From October 2026 to November 2026/],
    ['How much did I spend in 2019?', /no data for 2019/],
    ['Sing me a song', /did not understand/],
  ])('%s', (q, expected) => expect(ask(q).text).toMatch(expected));

  it('reports the figures of the month asked for', () => {
    expect(ask('Where did my money go last month?').text).toContain(show(november.costs));
    expect(ask('What was my revenue in November?').text).toContain(show(november.revenue));
    expect(ask('Did I make a profit last month?').text).toContain(show(Math.abs(november.net)));
    expect(ask('How much did I spend on marketing in November?').text).toContain(
      show(-(november.byCategory.marketing ?? 0)),
    );
  });
  it('answers its own suggestions, each with a source or a new question', () => {
    const seen = new Set<string>(STARTERS);
    for (const q of seen) {
      const a = ask(q);
      expect(a.text, q).not.toMatch(/did not understand|undefined|NaN|missing/);
      a.suggestions?.forEach((s) => seen.add(s));
    }
    expect(seen.size).toBeGreaterThanOrEqual(8);
  });
  it('never fails on odd input', () => {
    for (const q of [
      '',
      '???',
      '%',
      '$',
      '1e999',
      'what if',
      'what if I hire for $0 a month',
      '(((',
      'why'.repeat(500),
    ]) {
      expect(ask(q).text.length).toBeGreaterThan(0);
    }
  });
  it('asks for what it needs', () => {
    expect(answer('runway?', buildLedger([], null), 'USD').sources?.[0]?.href).toBe('/import');
    expect(answer('runway?', buildLedger(sample.transactions, null), 'USD').text).toMatch(
      /bank balance/,
    );
  });
});

describe('number check', () => {
  const known = collectNumbers({ cash: 12345.67, date: '2026-11-30', rows: [{ n: 48 }] });
  it('accepts correct roundings', () => {
    expect(
      untraceable(
        'You have $12,345.67, or $12,346, or $12.3K on Nov 30, 2026: 48 rows, 3 months.',
        known,
      ),
    ).toEqual([]);
  });
  it('rejects everything else', () => {
    expect(untraceable('You have $12,900 and $12.4K, 57% and 49 rows.', known)).toEqual([
      '$12,900',
      '$12.4K',
      '57%',
      '49',
    ]);
    expect(untraceable('That is 5%.', known)).toEqual(['5%']);
  });
});

describe('tools for the language model', () => {
  it('runs every tool', () => {
    const input = { start: '2026-11-01', end: '2026-11-30', kind: 'monthly_cost', value: 5000 };
    for (const tool of TOOLS)
      expect(runTool(tool.name, input, ledger).data, tool.name).toBeTruthy();
    expect(runTool('get_period', input, ledger).data).toMatchObject({
      costs: november.costs / 100,
    });
  });
  it('explains bad input', () => {
    expect(() => runTool('get_period', { start: 'x', end: '2026-01-01' }, ledger)).toThrow(/start/);
    expect(() => runTool('nope', {}, ledger)).toThrow(/no tool/);
    expect(() => runTool('run_scenario', { kind: 'magic', value: 1 }, ledger)).toThrow(/valid/);
  });
});

describe('askModel', () => {
  afterEach(() => vi.unstubAllGlobals());
  const replies = (...list: unknown[]) => {
    const fetch = vi.fn();
    list.forEach((r) => fetch.mockResolvedValueOnce(Response.json(r)));
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };
  const text = (value: string) => ({
    stop_reason: 'end_turn',
    content: [{ type: 'text', text: value }],
  });
  const tool = {
    stop_reason: 'tool_use',
    content: [
      { type: 'thinking', thinking: '', signature: 's' },
      {
        type: 'tool_use',
        id: 'a',
        name: 'get_period',
        input: { start: '2026-11-01', end: '2026-11-30' },
      },
    ],
  };
  const run = () =>
    askModel({
      key: 'test',
      question: 'Costs?',
      history: [],
      ledger,
      company: 'Test',
      currency: 'USD',
      signal: new AbortController().signal,
    });

  it('runs tools on this device and returns the sources', async () => {
    const fetch = replies(tool, text(`You spent **${show(november.costs)}**.`));
    await expect(run()).resolves.toMatchObject({
      sources: [{ href: '/transactions?from=2026-11-01&to=2026-11-30' }],
    });
    const second = JSON.parse(fetch.mock.calls[1]?.[1].body);
    expect(second.messages[1].content).toEqual(tool.content);
    expect(second.messages[2].content[0]).toMatchObject({ type: 'tool_result', tool_use_id: 'a' });
  });
  it('asks once for a correction and shows the corrected answer', async () => {
    replies(tool, text('You spent $999,999.'), text(`You spent ${show(november.costs)}.`));
    await expect(run()).resolves.toMatchObject({ text: `You spent ${show(november.costs)}.` });
  });
  it('never shows a figure it cannot trace', async () => {
    replies(tool, text('You spent $999,999.'), text('You spent $999,998.'));
    await expect(run()).rejects.toThrow(/could not be traced/);
  });
  it('explains a wrong key', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 401 })));
    await expect(run()).rejects.toThrow(/API key/);
  });
});
