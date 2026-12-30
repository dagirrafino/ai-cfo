'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { CashChart } from '@/components/charts/cash-chart';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { PageHeader, Panel } from '@/components/ui/layout';
import { STARTERS } from '@/lib/assistant/answer';
import { categoryName } from '@/lib/finance/categories';
import { daysBetween, dayMedium, dayShort, monthLong, today } from '@/lib/finance/dates';
import { isDue } from '@/lib/finance/decisions';
import { findInsights } from '@/lib/finance/insights';
import { spendingOf } from '@/lib/finance/ledger';
import { money, moneyExact, percent } from '@/lib/finance/money';
import { cn } from '@/lib/utils';
import { InsightList } from './insight-list';
import { NoData } from './no-data';
import { RunwayHeadline } from './runway-headline';
import { SpendingBars } from './spending-bars';
import { useWorkspace } from './workspace';

export function Dashboard() {
  const { workspace, ledger, currency } = useWorkspace();
  const insights = useMemo(() => findInsights(ledger, currency), [ledger, currency]);
  const { overview, range, months } = ledger;
  const { company } = workspace;

  if (!overview || !range) {
    return (
      <>
        <PageHeader title={company.name} />
        <NoData />
      </>
    );
  }

  const full = months.filter((m) => m.complete);
  const latest = full[full.length - 1] ?? months[months.length - 1];
  const before = full[full.length - 2];
  const due = workspace.decisions.filter((d) => isDue(d, today())).length;
  const age = daysBetween(range.end, today());

  return (
    <>
      <PageHeader title={company.name} description={`As of ${dayMedium(range.end)}`}>
        <Button asChild variant="outline">
          <Link href="/import">Import a statement</Link>
        </Button>
      </PageHeader>

      <Reminder age={age} due={due} />

      <Panel className="sm:p-8">
        <div className="mb-7 flex flex-wrap items-start justify-between gap-x-12 gap-y-6">
          <RunwayHeadline overview={overview} currency={currency} />
          <dl className="grid w-full grid-cols-3 gap-x-4 sm:w-auto sm:gap-x-10">
            <Figure
              label="In the bank"
              value={overview.cash === null ? 'Not set' : money(overview.cash, currency)}
            />
            <Figure label="Monthly income" value={money(overview.revenue, currency)} />
            <Figure label="Monthly costs" value={money(overview.costs, currency)} />
          </dl>
        </div>
        {overview.cash === null ? (
          <Button asChild>
            <Link href="/settings">Add your bank balance</Link>
          </Button>
        ) : (
          <CashChart ledger={ledger} currency={currency} />
        )}
        <p className="text-muted-foreground mt-4 text-[13px]">
          Monthly figures: {overview.basis}. Funding and transfers are left out.
        </p>
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Worth your attention">
          <InsightList insights={insights.slice(0, 4)} />
        </Panel>
        {latest && (
          <Panel title="Where the money went" aside={monthLong(latest.month)}>
            <SpendingBars items={spendingOf(latest)} currency={currency} period={latest} />
            <dl className="mt-5 grid grid-cols-3 gap-3 border-t pt-4">
              <Compare
                label="Revenue"
                value={latest.revenue}
                before={before?.revenue}
                currency={currency}
                up="good"
              />
              <Compare
                label="Costs"
                value={latest.costs}
                before={before?.costs}
                currency={currency}
                up="bad"
              />
              <Compare label="Result" value={latest.net} currency={currency} up="good" />
            </dl>
          </Panel>
        )}
        <AskPanel />
        <Panel
          title="Latest transactions"
          aside={
            <Link
              href="/transactions"
              className="text-primary font-medium underline-offset-4 hover:underline"
            >
              See all
            </Link>
          }
        >
          <ul className="divide-y">
            {ledger.transactions
              .slice(-6)
              .reverse()
              .map((t) => (
                <li
                  key={t.id}
                  className="flex items-baseline gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
                >
                  <span className="text-muted-foreground w-12 shrink-0">{dayShort(t.date)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{t.description}</span>
                    <span className="text-muted-foreground text-[13px]">
                      {categoryName(t.category)}
                    </span>
                  </span>
                  <span
                    className={cn('shrink-0 font-medium tabular-nums', t.amount > 0 && 'text-good')}
                  >
                    {moneyExact(t.amount, currency)}
                  </span>
                </li>
              ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

const Figure = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-muted-foreground text-[13px]">{label}</dt>
    <dd className="mt-0.5 text-lg font-semibold tracking-tight sm:text-xl">{value}</dd>
  </div>
);

function Compare({
  label,
  value,
  before,
  currency,
  up,
}: {
  label: string;
  value: number;
  before?: number;
  currency: string;
  up: 'good' | 'bad';
}) {
  const change = before ? value / before - 1 : null;
  const isGood = change !== null && change > 0 === (up === 'good');
  return (
    <div>
      <dt className="text-muted-foreground text-[13px]">{label}</dt>
      <dd className="font-semibold tabular-nums">{money(value, currency)}</dd>
      {change !== null && Math.abs(change) >= 0.005 && (
        <dd className={cn('text-[13px]', isGood ? 'text-good' : 'text-critical')}>
          {change > 0 ? 'Up' : 'Down'} {percent(Math.abs(change))}
        </dd>
      )}
    </div>
  );
}

function Reminder({ age, due }: { age: number; due: number }) {
  const { workspace } = useWorkspace();
  if (due > 0) {
    return (
      <Notice href="/decisions" action="Review">
        {due === 1 ? 'A decision is' : `${due} decisions are`} ready to compare with what really
        happened.
      </Notice>
    );
  }
  if (workspace.isSample) return null;
  if (age > 35) {
    return (
      <Notice href="/import" action="Import a newer statement">
        Your latest transaction is {age} days old, so these figures lag behind.
      </Notice>
    );
  }
  const backup = workspace.lastBackupAt?.slice(0, 10);
  if (!backup || daysBetween(backup, today()) > 30) {
    return (
      <Notice href="/settings#backup" action="Make a backup">
        Your data is only in this browser.{' '}
        {backup ? 'Your last backup is over a month old.' : 'Keep a copy somewhere safe.'}
      </Notice>
    );
  }
  return null;
}

const Notice = ({
  href,
  action,
  children,
}: {
  href: string;
  action: string;
  children: React.ReactNode;
}) => (
  <p className="bg-accent mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl px-4 py-3 text-sm">
    <span>{children}</span>
    <Link href={href} className="font-semibold underline underline-offset-4">
      {action}
    </Link>
  </p>
);

function AskPanel() {
  const router = useRouter();
  const [text, setText] = useState('');
  const ask = (question: string) => router.push(`/ask?q=${encodeURIComponent(question)}`);
  return (
    <Panel title="Ask about your money">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) ask(text.trim());
        }}
      >
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What if I hire someone?"
          aria-label="Your question"
        />
        <Button type="submit" size="icon" aria-label="Ask">
          <ArrowRight />
        </Button>
      </form>
      <ul className="mt-4 space-y-1">
        {STARTERS.map((q) => (
          <li key={q}>
            <button
              type="button"
              onClick={() => ask(q)}
              className="text-muted-foreground hover:bg-muted hover:text-foreground -mx-2 w-full rounded-lg px-2 py-2 text-left text-sm"
            >
              {q}
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
