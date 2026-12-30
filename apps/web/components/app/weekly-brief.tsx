'use client';

import { Copy, Printer } from 'lucide-react';
import { useMemo } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PageHeader, Panel } from '@/components/ui/layout';
import { type Brief, buildBrief } from '@/lib/finance/brief';
import { categoryName } from '@/lib/finance/categories';
import { dayMedium, dayShort } from '@/lib/finance/dates';
import { formatRunway } from '@/lib/finance/forecast';
import type { Overview } from '@/lib/finance/ledger';
import { money, moneyExact, moneySigned } from '@/lib/finance/money';
import { InsightList } from './insight-list';
import { NoData } from './no-data';
import { useWorkspace } from './workspace';

function asText(company: string, brief: Brief, overview: Overview, currency: string) {
  const show = (c: number) => money(c, currency);
  return [
    `${company}, week to ${dayMedium(brief.week.end)}`,
    '',
    brief.cash === null
      ? null
      : `Bank balance: ${show(brief.cash)} (${moneySigned(brief.cashChange, currency)} this week)`,
    overview.runwayState === 'burning' ? `Runway: ${formatRunway(overview.runwayMonths)}` : null,
    `Revenue: ${show(brief.week.revenue)} (week before: ${show(brief.previous.revenue)})`,
    `Costs: ${show(brief.week.costs)} (week before: ${show(brief.previous.costs)})`,
    ...(brief.insights.length
      ? ['', 'Worth attention:', ...brief.insights.map((i) => `- ${i.title}. ${i.detail}`)]
      : []),
    ...(brief.upcoming.length
      ? [
          '',
          'Coming up:',
          ...brief.upcoming.map(
            (r) => `- ${r.merchant}: ${moneyExact(-r.amount, currency)} around ${dayShort(r.next)}`,
          ),
        ]
      : []),
  ]
    .filter((line) => line !== null)
    .join('\n');
}

export function WeeklyBrief() {
  const { workspace, ledger, currency } = useWorkspace();
  const brief = useMemo(() => buildBrief(ledger, currency), [ledger, currency]);
  const { overview } = ledger;
  if (!brief || !overview) {
    return (
      <>
        <PageHeader title="Weekly brief" />
        <NoData />
      </>
    );
  }
  const { week, previous } = brief;
  const figures = [
    ...(brief.cash === null
      ? []
      : [
          {
            label: 'Bank balance',
            value: money(brief.cash, currency),
            note: `${moneySigned(brief.cashChange, currency)} this week`,
          },
        ]),
    {
      label: 'Runway',
      value:
        overview.runwayState === 'unknown'
          ? 'Needs a balance'
          : formatRunway(overview.runwayMonths),
      note: 'at the average pace',
    },
    {
      label: 'Revenue',
      value: money(week.revenue, currency),
      note: `${money(previous.revenue, currency)} the week before`,
    },
    {
      label: 'Costs',
      value: money(week.costs, currency),
      note: `${money(previous.costs, currency)} the week before`,
    },
  ];

  return (
    <>
      <PageHeader
        title="Weekly brief"
        description={`${workspace.company.name}, ${dayMedium(week.start)} to ${dayMedium(week.end)}`}
      >
        <Button
          variant="outline"
          className="no-print"
          onClick={() =>
            navigator.clipboard
              .writeText(asText(workspace.company.name, brief, overview, currency))
              .then(
                () => toast.success('Copied. Paste it into an email or a chat.'),
                () => toast.error('Your browser did not allow copying.'),
              )
          }
        >
          <Copy /> Copy as text
        </Button>
        <Button variant="outline" className="no-print" onClick={() => window.print()}>
          <Printer /> Print
        </Button>
      </PageHeader>

      <dl className="bg-card mb-6 grid grid-cols-2 gap-x-6 gap-y-6 rounded-2xl border p-5 sm:p-6 lg:grid-cols-4">
        {figures.map((f) => (
          <div key={f.label}>
            <dt className="text-muted-foreground text-sm">{f.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight">{f.value}</dd>
            <dd className="text-muted-foreground mt-0.5 text-[13px]">{f.note}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Worth your attention">
          <InsightList insights={brief.insights} />
        </Panel>
        <Panel title="Coming up in two weeks">
          <Rows
            empty="No regular payments expected."
            rows={brief.upcoming.map((r) => ({
              key: r.merchant + r.next,
              date: dayShort(r.next),
              name: r.merchant,
              amount: moneyExact(-r.amount, currency),
            }))}
          />
        </Panel>
        <Panel title="Largest movements">
          <Rows
            empty="No transactions this week."
            rows={brief.largest.map((t) => ({
              key: t.id,
              date: dayShort(t.date),
              name: t.description,
              amount: moneyExact(t.amount, currency),
            }))}
          />
        </Panel>
        <Panel title="Costs this week">
          <Rows
            empty="No costs this week."
            rows={brief.spending.map((s) => ({
              key: s.category,
              name: categoryName(s.category),
              amount: money(s.amount, currency),
            }))}
          />
        </Panel>
      </div>
    </>
  );
}

function Rows({
  rows,
  empty,
}: {
  rows: { key: string; date?: string; name: string; amount: string }[];
  empty: string;
}) {
  if (!rows.length) return <p className="text-muted-foreground text-[15px]">{empty}</p>;
  return (
    <ul className="divide-y text-sm">
      {rows.map((r) => (
        <li key={r.key} className="flex gap-3 py-2.5 first:pt-0 last:pb-0">
          {r.date && <span className="text-muted-foreground w-12 shrink-0">{r.date}</span>}
          <span className="min-w-0 flex-1 truncate">{r.name}</span>
          <span className="shrink-0 font-medium tabular-nums">{r.amount}</span>
        </li>
      ))}
    </ul>
  );
}
