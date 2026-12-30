'use client';

import { useMemo, useState } from 'react';
import { axis } from '@/components/charts/cash-chart';
import { MonthBars } from '@/components/charts/month-bars';
import { PageHeader, Panel } from '@/components/ui/layout';
import { categoryName } from '@/lib/finance/categories';
import { addDays, dayMedium, monthMedium } from '@/lib/finance/dates';
import { money, moneyExact, moneySigned } from '@/lib/finance/money';
import { findRecurring } from '@/lib/finance/recurring';
import { cn } from '@/lib/utils';
import { NoData } from './no-data';
import { PeriodSelect } from './period-select';
import { useWorkspace } from './workspace';

export function CashFlow() {
  const { ledger, currency } = useWorkspace();
  const [count, setCount] = useState(12);
  const recurring = useMemo(
    () => findRecurring(ledger.transactions).filter((r) => r.amount < 0),
    [ledger],
  );
  if (!ledger.range) {
    return (
      <>
        <PageHeader title="Cash flow" />
        <NoData />
      </>
    );
  }
  const months = ledger.months.slice(-count);
  const hasBalance = ledger.overview?.cash !== null;
  const cell = 'px-3 py-2.5 text-right tabular-nums';

  return (
    <>
      <PageHeader
        title="Cash flow"
        description="All money that reached or left the bank, including funding and transfers."
      >
        <PeriodSelect value={count} onChange={setCount} available={ledger.months.length} />
      </PageHeader>
      <div className="space-y-6">
        <Panel>
          <MonthBars
            data={months.map((m) => ({
              month: m.month,
              in: m.moneyIn,
              out: m.moneyOut,
              complete: m.complete,
            }))}
            names={{ in: 'Money in', out: 'Money out' }}
            format={(c) => money(c, currency)}
            formatAxis={axis(currency)}
          />
          <div
            role="region"
            aria-label="Cash flow per month"
            tabIndex={0}
            className="-mx-5 mt-6 overflow-x-auto border-t px-2 pt-2 sm:-mx-6 sm:px-3"
          >
            <table className="w-full min-w-[30rem] text-sm">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 text-left font-medium">Month</th>
                  {['Money in', 'Money out', 'Change', ...(hasBalance ? ['End balance'] : [])].map(
                    (h) => (
                      <th key={h} className="px-3 py-2.5 text-right font-medium">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {[...months].reverse().map((m) => {
                  const end = ledger.range && m.end > ledger.range.end ? ledger.range.end : m.end;
                  const net = m.moneyIn - m.moneyOut;
                  return (
                    <tr key={m.month} className="border-t">
                      <th className="whitespace-nowrap px-3 py-2.5 text-left font-normal">
                        {monthMedium(m.month)}
                        {!m.complete && (
                          <span className="text-muted-foreground ml-2 text-[13px]">partly</span>
                        )}
                      </th>
                      <td className={cell}>{money(m.moneyIn, currency)}</td>
                      <td className={cell}>{money(m.moneyOut, currency)}</td>
                      <td className={cn(cell, net >= 0 ? 'text-good' : 'text-critical')}>
                        {moneySigned(net, currency)}
                      </td>
                      {hasBalance && (
                        <td className={cn(cell, 'font-medium')}>
                          {money(ledger.cashAt(end) ?? 0, currency)}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel
          title="Regular payments"
          aside={
            recurring.length > 0 &&
            `${money(
              recurring.reduce((s, r) => s - r.monthly, 0),
              currency,
            )} a month`
          }
        >
          {recurring.length === 0 ? (
            <p className="text-muted-foreground text-[15px]">
              None found yet. It takes about three months of data to recognise them.
            </p>
          ) : (
            <ul className="divide-y text-sm">
              {recurring.map((r) => (
                <li
                  key={`${r.merchant}-${r.category}`}
                  className="flex items-baseline gap-4 py-2.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.merchant}</span>
                    <span className="text-muted-foreground text-[13px]">
                      {categoryName(r.category)}, every {r.every}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-medium tabular-nums">
                      {moneyExact(-r.amount, currency)}
                    </span>
                    <span className="text-muted-foreground text-[13px]">
                      {r.next < addDays(ledger.range?.end ?? r.next, 1)
                        ? 'Expected by now'
                        : `Next about ${dayMedium(r.next)}`}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
