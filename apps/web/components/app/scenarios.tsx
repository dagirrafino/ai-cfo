'use client';

import { Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CashChart } from '@/components/charts/cash-chart';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { EmptyState, PageHeader, Panel } from '@/components/ui/layout';
import { usualSpending } from '@/lib/assistant/whatif';
import { addDays, addMonths, monthMedium, monthOf } from '@/lib/finance/dates';
import { forecast, formatRunway } from '@/lib/finance/forecast';
import { PROCESSOR, topPayers } from '@/lib/finance/insights';
import type { Ledger } from '@/lib/finance/ledger';
import { money, parseMoney } from '@/lib/finance/money';
import type { Adjustment, AdjustmentKind, Scenario } from '@/lib/finance/types';
import { cn, newId } from '@/lib/utils';
import { NoData } from './no-data';
import { useWorkspace } from './workspace';

const KINDS: { kind: AdjustmentKind; label: string }[] = [
  { kind: 'monthly_cost', label: 'Extra cost each month' },
  { kind: 'monthly_saving', label: 'Saving each month' },
  { kind: 'monthly_revenue', label: 'Change in monthly revenue' },
  { kind: 'revenue_growth', label: 'Revenue growth in % a month' },
  { kind: 'one_off_cost', label: 'One-off cost' },
  { kind: 'one_off_income', label: 'Money raised or received once' },
];

const adjustment = (
  kind: AdjustmentKind,
  label: string,
  value: number,
  startMonth = 1,
): Adjustment => ({
  id: newId(),
  kind,
  label,
  value: kind === 'revenue_growth' ? value : Math.round(value / 100) * 100,
  startMonth,
});

/** Starting points, filled in from the company's own figures. */
function templates(ledger: Ledger): { name: string; adjustments: () => Adjustment[] }[] {
  const { overview, range } = ledger;
  if (!overview || !range) return [];
  const payer = topPayers(ledger.transactions, addDays(range.end, -89), range.end).find(
    (p) => !PROCESSOR.test(p.name),
  );
  const marketing = usualSpending(ledger, 'marketing');
  return [
    {
      name: 'Hire someone',
      adjustments: () => [
        adjustment('monthly_cost', 'New hire', Math.max(100_000, overview.costs * 0.2), 2),
      ],
    },
    {
      name: 'Raise prices by 10%',
      adjustments: () => [adjustment('monthly_revenue', 'Higher prices', overview.revenue * 0.1)],
    },
    marketing > 0
      ? {
          name: 'Halve marketing',
          adjustments: () => [adjustment('monthly_saving', 'Less marketing', marketing / 2)],
        }
      : {
          name: 'Cut costs by 15%',
          adjustments: () => [adjustment('monthly_saving', 'Lower costs', overview.costs * 0.15)],
        },
    {
      name: 'Raise money',
      adjustments: () => [adjustment('one_off_income', 'Investment', overview.costs * 12, 3)],
    },
    ...(payer
      ? [
          {
            name: `Lose ${payer.name}`,
            adjustments: () => [
              adjustment('monthly_revenue', `${payer.name} leaves`, -payer.amount / 3),
            ],
          },
        ]
      : []),
  ];
}

export function Scenarios() {
  const { workspace, ledger, change } = useWorkspace();
  const [selected, setSelected] = useState<string | null>(null);
  const { scenarios } = workspace;
  const scenario = scenarios.find((s) => s.id === selected) ?? scenarios[0];

  async function add(name: string, adjustments: Adjustment[]) {
    const next: Scenario = { id: newId(), name, adjustments };
    if (await change((w) => ({ ...w, scenarios: [...w.scenarios, next] }))) setSelected(next.id);
  }
  async function remove(target: Scenario) {
    if (
      !(await change((w) => ({ ...w, scenarios: w.scenarios.filter((s) => s.id !== target.id) })))
    )
      return;
    setSelected(null);
    toast('Scenario deleted', {
      action: {
        label: 'Undo',
        onClick: () => void change((w) => ({ ...w, scenarios: [...w.scenarios, target] })),
      },
    });
  }

  const header = (
    <PageHeader
      title="Scenarios"
      description="See what a plan does to your runway before you commit to it."
    />
  );
  if (!ledger.range)
    return (
      <>
        {header}
        <NoData />
      </>
    );
  if (ledger.overview?.cash === null) {
    return (
      <>
        {header}
        <EmptyState
          title="Add your bank balance first"
          action={
            <Button asChild>
              <Link href="/settings">Open settings</Link>
            </Button>
          }
        >
          A forecast needs to know how much money you start with.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      {header}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground mr-1 text-sm">Start with</span>
        {templates(ledger).map((t) => (
          <Button
            key={t.name}
            variant="outline"
            size="sm"
            onClick={() => void add(t.name, t.adjustments())}
          >
            <Plus /> {t.name}
          </Button>
        ))}
      </div>
      {!scenario ? (
        <EmptyState title="No scenarios yet">
          Pick a starting point above. You can change every number afterwards.
        </EmptyState>
      ) : (
        <>
          {scenarios.length > 1 && (
            <div
              role="tablist"
              aria-label="Your scenarios"
              className="mb-4 flex gap-1 overflow-x-auto p-1"
            >
              {scenarios.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={s.id === scenario.id}
                  onClick={() => setSelected(s.id)}
                  className="text-muted-foreground hover:bg-muted aria-selected:bg-accent aria-selected:text-foreground h-9 shrink-0 rounded-lg px-3.5 text-sm aria-selected:font-medium"
                >
                  {s.name || 'Untitled'}
                </button>
              ))}
            </div>
          )}
          <Editor key={scenario.id} scenario={scenario} onRemove={() => void remove(scenario)} />
        </>
      )}
    </>
  );
}

function Editor({ scenario, onRemove }: { scenario: Scenario; onRemove: () => void }) {
  const { ledger, currency, change } = useWorkspace();
  const [draft, setDraft] = useState(scenario);
  const pending = useRef<Scenario | null>(null);
  const save = useRef(change);
  save.current = change;

  // Saves a moment after the last change, and when the page is left.
  useEffect(() => {
    const flush = () => {
      const next = pending.current;
      pending.current = null;
      if (next)
        void save.current((w) => ({
          ...w,
          scenarios: w.scenarios.map((s) => (s.id === next.id ? next : s)),
        }));
    };
    const timer = setTimeout(flush, 500);
    return () => clearTimeout(timer);
  }, [draft]);
  useEffect(
    () => () => {
      const next = pending.current;
      pending.current = null;
      if (next)
        void save.current((w) => ({
          ...w,
          scenarios: w.scenarios.map((s) => (s.id === next.id ? next : s)),
        }));
    },
    [],
  );

  const update = (next: Scenario) => {
    pending.current = next;
    setDraft(next);
  };
  const setAdjustment = (id: string, patch: Partial<Adjustment>) =>
    update({
      ...draft,
      adjustments: draft.adjustments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    });

  const { overview, range } = ledger;
  const results = useMemo(() => {
    if (!overview || overview.cash === null) return null;
    const base = { cash: overview.cash, revenue: overview.revenue, costs: overview.costs };
    return { now: forecast(base, [], 12), then: forecast(base, draft.adjustments, 12) };
  }, [overview, draft.adjustments]);
  const chartScenario = useMemo(
    () => (results ? { name: draft.name || 'This plan', result: results.then } : undefined),
    [results, draft.name],
  );
  if (!results || !range) return null;

  const { now, then } = results;
  const monthsNow = now.runwayMonths;
  const monthsThen = then.runwayMonths;
  const difference = monthsNow !== null && monthsThen !== null ? monthsThen - monthsNow : null;
  const isBetter =
    monthsThen === null ? monthsNow !== null : difference !== null && difference > 0.05;
  const isWorse =
    monthsNow === null ? monthsThen !== null : difference !== null && difference < -0.05;
  const current = monthOf(range.end);

  return (
    <div className="grid gap-6">
      <Panel className="sm:p-8">
        <div className="mb-7 grid gap-6 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div aria-live="polite">
            <p className="text-muted-foreground text-[15px]">Runway with this plan</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">
              {formatRunway(monthsThen)}
            </p>
            <p
              className={cn(
                'mt-2 text-[15px]',
                isBetter ? 'text-good' : isWorse ? 'text-critical' : 'text-muted-foreground',
              )}
            >
              {difference !== null && (isBetter || isWorse)
                ? `${formatRunway(Math.abs(difference))} ${isBetter ? 'longer' : 'shorter'} than now`
                : isBetter
                  ? `Now it is ${formatRunway(monthsNow)}`
                  : isWorse
                    ? 'Now the money is not running out'
                    : 'The same as now'}
            </p>
          </div>
          <Outcome
            label="Balance in 12 months"
            value={then.months[12]?.cash ?? 0}
            now={now.months[12]?.cash ?? 0}
            currency={currency}
          />
          <Outcome
            label="Monthly result by then"
            value={(then.months[12]?.revenue ?? 0) - (then.months[12]?.costs ?? 0)}
            now={(now.months[12]?.revenue ?? 0) - (now.months[12]?.costs ?? 0)}
            currency={currency}
          />
        </div>
        <CashChart ledger={ledger} currency={currency} scenario={chartScenario} history={92} />
      </Panel>

      <Panel>
        <div className="mb-5 flex items-center gap-3">
          <Input
            value={draft.name}
            maxLength={80}
            aria-label="Name of this scenario"
            onChange={(e) => update({ ...draft, name: e.target.value })}
            className="max-w-sm font-semibold"
          />
          <Button
            variant="ghost"
            className="ml-auto"
            aria-label="Delete this scenario"
            onClick={() => {
              pending.current = null;
              onRemove();
            }}
          >
            <Trash2 /> <span className="hidden sm:inline">Delete this scenario</span>
          </Button>
        </div>
        <ul className="space-y-3">
          {draft.adjustments.map((a) => (
            <li
              key={a.id}
              className="grid grid-cols-[1fr_1fr_auto] gap-2 rounded-xl border p-3 md:grid-cols-[1.2fr_1.3fr_1fr_1fr_auto] md:border-0 md:p-0"
            >
              <Input
                aria-label="Name of this change"
                value={a.label}
                maxLength={80}
                placeholder="What changes?"
                className="col-span-2 md:col-span-1"
                onChange={(e) => setAdjustment(a.id, { label: e.target.value })}
              />
              <Select
                aria-label="Kind of change"
                value={a.kind}
                className="col-span-3 md:col-span-1"
                onChange={(e) => {
                  const kind = e.target.value as AdjustmentKind;
                  // An amount means nothing as a percentage, nor the other way round.
                  const isSwitch = (kind === 'revenue_growth') !== (a.kind === 'revenue_growth');
                  setAdjustment(a.id, {
                    kind,
                    value: isSwitch
                      ? kind === 'revenue_growth'
                        ? 5
                        : 100_000
                      : kind === 'monthly_revenue'
                        ? a.value
                        : Math.abs(a.value),
                  });
                }}
              >
                {KINDS.map((k) => (
                  <option key={k.kind} value={k.kind}>
                    {k.label}
                  </option>
                ))}
              </Select>
              <AmountInput
                key={a.kind}
                adjustment={a}
                currency={currency}
                onChange={(value) => setAdjustment(a.id, { value })}
              />
              <Select
                aria-label="Starts in"
                className="col-span-2 md:col-span-1"
                value={a.startMonth}
                onChange={(e) => setAdjustment(a.id, { startMonth: Number(e.target.value) })}
              >
                {Array.from({ length: Math.max(12, a.startMonth) }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    From {monthMedium(addMonths(current, n))}
                  </option>
                ))}
              </Select>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${a.label || 'this change'}`}
                className="col-start-3 row-start-1 md:col-start-auto"
                onClick={() =>
                  update({ ...draft, adjustments: draft.adjustments.filter((x) => x.id !== a.id) })
                }
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() =>
            update({
              ...draft,
              adjustments: [...draft.adjustments, adjustment('monthly_cost', '', 100_000)],
            })
          }
        >
          <Plus /> Add a change
        </Button>
        <p className="text-muted-foreground mt-5 text-[13px]">
          The forecast repeats your average month ({overview?.basis}) and applies these changes. It
          does not know about seasons or late payments.
        </p>
      </Panel>
    </div>
  );
}

function Outcome({
  label,
  value,
  now,
  currency,
}: {
  label: string;
  value: number;
  now: number;
  currency: string;
}) {
  return (
    <div>
      <p className="text-muted-foreground text-[15px]">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{money(value, currency)}</p>
      <p className="text-muted-foreground mt-1 text-sm">Now heading for {money(now, currency)}</p>
    </div>
  );
}

function AmountInput({
  adjustment: a,
  currency,
  onChange,
}: {
  adjustment: Adjustment;
  currency: string;
  onChange: (value: number) => void;
}) {
  const isPercent = a.kind === 'revenue_growth';
  const [text, setText] = useState(
    isPercent ? String(a.value) : (a.value / 100).toLocaleString('en-US'),
  );
  const read = (s: string) => {
    if (!isPercent) return parseMoney(s);
    const value = Number(s.replace(',', '.').replace('%', ''));
    return s.trim() && Number.isFinite(value) && Math.abs(value) <= 100 ? value : null;
  };
  const invalid = read(text) === null;
  return (
    <div className="relative">
      <Input
        inputMode="decimal"
        value={text}
        aria-invalid={invalid}
        className="pr-12 tabular-nums"
        aria-label={isPercent ? 'Percentage per month' : 'Amount'}
        onChange={(e) => {
          setText(e.target.value);
          const value = read(e.target.value);
          if (value !== null)
            onChange(a.kind === 'monthly_revenue' || isPercent ? value : Math.abs(value));
        }}
      />
      <span className="text-muted-foreground pointer-events-none absolute right-3 top-2.5 text-[13px]">
        {isPercent ? '%' : currency}
      </span>
    </div>
  );
}
