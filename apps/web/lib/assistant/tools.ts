import { CATEGORY_IDS, type CategoryId, categoryName } from '../finance/categories';
import { isValidDay } from '../finance/dates';
import { forecast } from '../finance/forecast';
import { findInsights, topPayers, transactionsLink } from '../finance/insights';
import { type Ledger, spendingOf, summarize } from '../finance/ledger';
import { findRecurring } from '../finance/recurring';
import type { Adjustment, AdjustmentKind, ChatMessage } from '../finance/types';

export interface Tool {
  name: string;
  description: string;
  input_schema: { type: 'object'; properties: Record<string, unknown>; required?: string[] };
}

const day = (description: string) => ({
  type: 'string',
  description: `${description}, as YYYY-MM-DD`,
});
const period = { start: day('First day'), end: day('Last day') };

export const TOOLS: Tool[] = [
  {
    name: 'get_overview',
    description:
      'The current position: bank balance, average monthly revenue, costs and result, runway in months and the day the money runs out. Call it for questions about runway, cash or burn.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'get_period',
    description:
      'Revenue, costs, result, funding and spending per category for a range of days. Call it once for each period when you compare periods.',
    input_schema: { type: 'object', properties: period, required: ['start', 'end'] },
  },
  {
    name: 'search_transactions',
    description:
      'Transactions that match a text, a category or both, with their total. Returns the 20 largest.',
    input_schema: {
      type: 'object',
      properties: {
        ...period,
        text: { type: 'string', description: 'Part of the description, such as a company name' },
        category: { type: 'string', enum: CATEGORY_IDS },
      },
    },
  },
  {
    name: 'get_customers',
    description: 'Who paid how much over a range of days, with their share of revenue.',
    input_schema: { type: 'object', properties: period, required: ['start', 'end'] },
  },
  {
    name: 'get_recurring',
    description:
      'Payments that come back at a steady rhythm, such as subscriptions, rent and payroll.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'get_alerts',
    description:
      'What stands out right now: short runway, cost jumps, double charges, price rises, dependence on one customer.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'run_scenario',
    description:
      'What a change would do to runway and to the balance after twelve months. Call it for every "what if" question.',
    input_schema: {
      type: 'object',
      properties: {
        kind: {
          type: 'string',
          enum: [
            'monthly_cost',
            'monthly_saving',
            'monthly_revenue',
            'revenue_growth',
            'one_off_cost',
            'one_off_income',
          ] satisfies AdjustmentKind[],
        },
        value: {
          type: 'number',
          description:
            'An amount, or a percentage per month for revenue_growth. Negative monthly_revenue means losing revenue.',
        },
        start_month: {
          type: 'integer',
          description: 'Months from now until it starts. 1 is next month.',
        },
      },
      required: ['kind', 'value'],
    },
  },
];

type Source = NonNullable<ChatMessage['sources']>[number];
export interface ToolResult {
  data: unknown;
  source?: Source;
}

const major = (cents: number) => Math.round(cents) / 100;

/** Runs a tool on the ledger. Throws with a message the model can act on. */
export function runTool(name: string, input: Record<string, unknown>, ledger: Ledger): ToolResult {
  const { overview, range, transactions } = ledger;
  if (!overview || !range) throw new Error('There are no transactions yet.');

  const readDay = (key: 'start' | 'end') => {
    const value = input[key];
    if (value === undefined) return range[key];
    if (typeof value !== 'string' || !isValidDay(value))
      throw new Error(`${key} must be a date like 2026-10-31.`);
    return value;
  };
  const start = readDay('start');
  const end = readDay('end');
  const link = (label: string, params: Record<string, string> = {}): Source => ({
    label,
    href: transactionsLink({ ...params, from: start, to: end }),
  });

  switch (name) {
    case 'get_overview':
      return {
        data: {
          data_from: range.start,
          data_until: range.end,
          averages_are: overview.basis,
          monthly_revenue: major(overview.revenue),
          monthly_costs: major(overview.costs),
          monthly_result: major(overview.net),
          bank_balance: overview.cash === null ? 'not entered yet' : major(overview.cash),
          runway_months:
            overview.runwayMonths === null
              ? overview.runwayState
              : Number(overview.runwayMonths.toFixed(1)),
          money_runs_out_on: overview.zeroDay,
        },
        source: {
          label: 'Transactions behind the averages',
          href: transactionsLink({ from: overview.basisStart, to: overview.basisEnd }),
        },
      };
    case 'get_period': {
      const s = summarize(transactions, start, end);
      return {
        data: {
          start,
          end,
          transactions: s.count,
          revenue: major(s.revenue),
          costs: major(s.costs),
          result: major(s.net),
          funding: major(s.funding),
          costs_by_category: spendingOf(s).map((c) => ({
            category: categoryName(c.category),
            amount: major(c.amount),
            percent_of_costs: Math.round((c.amount / Math.max(1, s.costs)) * 100),
          })),
        },
        source: link(`Transactions from ${start} to ${end}`),
      };
    }
    case 'search_transactions': {
      const text = typeof input.text === 'string' ? input.text.toLowerCase() : '';
      const category = CATEGORY_IDS.find((id) => id === input.category) as CategoryId | undefined;
      const found = transactions.filter(
        (t) =>
          t.date >= start &&
          t.date <= end &&
          (!text || t.description.toLowerCase().includes(text)) &&
          (!category || t.category === category),
      );
      return {
        data: {
          count: found.length,
          total: major(found.reduce((sum, t) => sum + t.amount, 0)),
          largest: [...found]
            .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
            .slice(0, 20)
            .map((t) => ({
              date: t.date,
              description: t.description,
              amount: major(t.amount),
              category: categoryName(t.category),
            })),
        },
        source: link(text ? `Transactions with "${text}"` : 'Matching transactions', {
          ...(text ? { q: text } : {}),
          ...(category ? { category } : {}),
        }),
      };
    }
    case 'get_customers': {
      const payers = topPayers(transactions, start, end);
      const total = payers.reduce((sum, p) => sum + p.amount, 0);
      return {
        data: payers.slice(0, 15).map((p) => ({
          name: p.name,
          amount: major(p.amount),
          percent_of_revenue: Math.round((p.amount / total) * 100),
        })),
        source: link('Transactions in this period'),
      };
    }
    case 'get_recurring':
      return {
        data: findRecurring(transactions).map((r) => ({
          name: r.merchant,
          category: categoryName(r.category),
          amount: major(r.amount),
          every: r.every,
          per_month: major(r.monthly),
          next: r.next,
        })),
      };
    case 'get_alerts':
      // Money is formatted without a sign the model could take for its own.
      return {
        data: findInsights(ledger, 'USD').map((i) => ({
          title: i.title,
          detail: i.detail.replace(/\$/g, ''),
        })),
      };
    case 'run_scenario': {
      if (overview.cash === null) throw new Error('The bank balance has not been entered yet.');
      const kind = TOOLS.find((t) => t.name === name)?.input_schema.properties.kind as {
        enum: AdjustmentKind[];
      };
      const value = Number(input.value);
      if (!kind.enum.includes(input.kind as AdjustmentKind) || !Number.isFinite(value)) {
        throw new Error('kind or value is not valid.');
      }
      const adjustment: Adjustment = {
        id: 'model',
        kind: input.kind as AdjustmentKind,
        label: '',
        value: input.kind === 'revenue_growth' ? value : Math.round(value * 100),
        startMonth: Math.min(36, Math.max(1, Math.round(Number(input.start_month ?? 1)) || 1)),
      };
      const base = { cash: overview.cash, revenue: overview.revenue, costs: overview.costs };
      const describe = (adjustments: Adjustment[]) => {
        const f = forecast(base, adjustments, 12);
        return {
          runway_months:
            f.runwayMonths === null ? 'more than ten years' : Number(f.runwayMonths.toFixed(1)),
          balance_after_12_months: major(f.months[12]?.cash ?? 0),
        };
      };
      return {
        data: { now: describe([]), with_change: describe([adjustment]) },
        source: { label: 'Open scenarios', href: '/scenarios' },
      };
    }
    default:
      throw new Error(`There is no tool called ${name}.`);
  }
}
