'use client';

import { Download } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { axis } from '@/components/charts/cash-chart';
import { MonthBars } from '@/components/charts/month-bars';
import { Button } from '@/components/ui/button';
import { PageHeader, Panel } from '@/components/ui/layout';
import { type CategoryKind, categoryName } from '@/lib/finance/categories';
import { monthMedium, today } from '@/lib/finance/dates';
import { transactionsLink } from '@/lib/finance/insights';
import { linesOf } from '@/lib/finance/ledger';
import { money, percent } from '@/lib/finance/money';
import { csvCell } from '@/lib/import/csv';
import { cn, download } from '@/lib/utils';
import { NoData } from './no-data';
import { PeriodSelect } from './period-select';
import { useWorkspace } from './workspace';

type Row =
  | { type: 'heading'; label: string }
  | { type: 'line' | 'total'; label: string; values: number[]; href?: string }
  | { type: 'ratio'; label: string; values: (number | null)[] };

export function ProfitAndLoss() {
  const { ledger, currency } = useWorkspace();
  const [count, setCount] = useState(6);
  if (!ledger.range) {
    return (
      <>
        <PageHeader title="Profit and loss" />
        <NoData />
      </>
    );
  }

  const months = ledger.months.slice(-count);
  const withTotal = (values: number[]) => [...values, values.reduce((a, b) => a + b, 0)];
  const section = (kind: CategoryKind) => {
    const lines = linesOf(months, kind);
    return {
      rows: lines.map((l): Row => ({
        type: 'line',
        label: categoryName(l.category),
        values: withTotal(l.values),
        href: transactionsLink({
          category: l.category,
          from: months[0]?.start ?? '',
          to: months[months.length - 1]?.end ?? '',
        }),
      })),
      sum: withTotal(months.map((_, i) => lines.reduce((s, l) => s + (l.values[i] ?? 0), 0))),
    };
  };
  const add = (...lists: number[][]) =>
    (lists[0] ?? []).map((_, i) => lists.reduce((s, l) => s + (l[i] ?? 0), 0));

  const revenue = section('revenue');
  const direct = section('direct');
  const operating = section('operating');
  const tax = section('tax');
  const owner = section('owner');
  const gross = add(revenue.sum, direct.sum);
  const profit = add(gross, operating.sum, tax.sum);

  const rows: Row[] = [
    { type: 'heading', label: 'Revenue' },
    ...revenue.rows,
    { type: 'total', label: 'Total revenue', values: revenue.sum },
    ...(direct.rows.length
      ? [{ type: 'heading', label: 'Direct costs' } as Row, ...direct.rows]
      : []),
    { type: 'total', label: 'Gross profit', values: gross },
    { type: 'ratio', label: 'Gross margin', values: gross.map((g, i) => ratio(g, revenue.sum[i])) },
    ...(operating.rows.length
      ? [{ type: 'heading', label: 'Operating costs' } as Row, ...operating.rows]
      : []),
    ...(tax.rows.length ? [{ type: 'heading', label: 'Tax' } as Row, ...tax.rows] : []),
    { type: 'total', label: 'Net profit', values: profit },
    { type: 'ratio', label: 'Net margin', values: profit.map((p, i) => ratio(p, revenue.sum[i])) },
    ...(owner.rows.length
      ? [{ type: 'heading', label: 'After profit' } as Row, ...owner.rows]
      : []),
  ];

  const headers = [...months.map((m) => monthMedium(m.month)), 'Total'];
  function exportCsv() {
    const csv = [
      ['', ...headers],
      ...rows.map((r) =>
        r.type === 'heading'
          ? [r.label]
          : [
              r.label,
              ...r.values.map((v) =>
                v === null ? '' : r.type === 'ratio' ? `${Math.round(v * 100)}%` : v / 100,
              ),
            ],
      ),
    ];
    download(
      `profit-and-loss-${today()}.csv`,
      `\uFEFF${csv.map((r) => r.map(csvCell).join(',')).join('\r\n')}`,
      'text/csv',
    );
  }

  return (
    <>
      <PageHeader
        title="Profit and loss"
        description="Based on when money moved, not on invoice dates. Funding and transfers are left out."
      >
        <PeriodSelect value={count} onChange={setCount} available={ledger.months.length} />
        <Button variant="outline" onClick={exportCsv}>
          <Download /> Export
        </Button>
      </PageHeader>
      <Panel>
        <MonthBars
          data={months.map((m) => ({
            month: m.month,
            in: m.revenue,
            out: m.costs,
            complete: m.complete,
          }))}
          names={{ in: 'Revenue', out: 'Costs' }}
          format={(c) => money(c, currency)}
          formatAxis={axis(currency)}
          height={200}
        />
        <div
          role="region"
          aria-label="Profit and loss per month"
          tabIndex={0}
          className="-mx-5 mt-6 overflow-x-auto border-t sm:-mx-6"
        >
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted-foreground">
                <th className="bg-card sticky left-0 z-10 py-3 pl-5 pr-3 text-left font-medium sm:pl-6">
                  <span className="sr-only">Line</span>
                </th>
                {headers.map((h, i) => (
                  <th
                    key={h}
                    className="whitespace-nowrap px-3 py-3 text-right font-medium last:pr-6"
                  >
                    {h}
                    {months[i] && !months[i].complete && (
                      <span className="block text-[12px] font-normal">partly</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, n) =>
                r.type === 'heading' ? (
                  <tr key={n}>
                    <th
                      scope="rowgroup"
                      className="bg-card text-muted-foreground sticky left-0 pb-1.5 pl-5 pr-3 pt-5 text-left text-[13px] font-medium sm:pl-6"
                    >
                      {r.label}
                    </th>
                    <td colSpan={headers.length} />
                  </tr>
                ) : (
                  <tr
                    key={n}
                    className={cn(
                      r.type === 'total' && 'border-t font-semibold',
                      r.type === 'ratio' && 'text-muted-foreground',
                    )}
                  >
                    <th
                      scope="row"
                      className={cn(
                        'bg-card sticky left-0 max-w-40 py-2 pl-5 pr-3 text-left sm:max-w-none sm:whitespace-nowrap sm:pl-6',
                        r.type === 'total' ? 'font-semibold' : 'font-normal',
                      )}
                    >
                      {r.type === 'line' && r.href ? (
                        <Link href={r.href} className="underline-offset-4 hover:underline">
                          {r.label}
                        </Link>
                      ) : (
                        r.label
                      )}
                    </th>
                    {r.values.map((v, i) => (
                      <td
                        key={i}
                        className={cn(
                          'whitespace-nowrap px-3 py-2 text-right tabular-nums last:pr-6',
                          i === months.length && r.type === 'line' && 'font-medium',
                        )}
                      >
                        {v === null ? (
                          '–'
                        ) : r.type === 'ratio' ? (
                          percent(v)
                        ) : v === 0 ? (
                          <span className="text-muted-foreground">–</span>
                        ) : (
                          money(v, currency)
                        )}
                      </td>
                    ))}
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}

const ratio = (value: number, of: number | undefined) => (of && of > 0 ? value / of : null);
