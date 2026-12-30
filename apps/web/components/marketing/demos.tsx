'use client';

import { useMemo, useState } from 'react';
import { InsightList } from '@/components/app/insight-list';
import { RichText } from '@/components/app/rich-text';
import { RunwayHeadline } from '@/components/app/runway-headline';
import { CashChart } from '@/components/charts/cash-chart';
import { answer, STARTERS } from '@/lib/assistant/answer';
import { forecast, formatRunway } from '@/lib/finance/forecast';
import { findInsights } from '@/lib/finance/insights';
import { buildLedger } from '@/lib/finance/ledger';
import { money } from '@/lib/finance/money';
import { sampleWorkspace } from '@/lib/finance/sample';

// A fixed day, so the page looks the same on the server and in the browser.
const example = sampleWorkspace('2026-12-18');
const ledger = buildLedger(example.transactions, example.company.balance);
const insights = findInsights(ledger, 'USD').slice(0, 3);

/** The real overview, filled with the example company. */
export function Preview() {
  if (!ledger.overview) return null;
  return (
    <div className="bg-card grid overflow-hidden rounded-2xl border lg:grid-cols-[1fr_21rem]">
      <div className="min-w-0 p-5 sm:p-8">
        <div className="mb-8">
          <RunwayHeadline overview={ledger.overview} currency="USD" />
        </div>
        <CashChart ledger={ledger} currency="USD" />
      </div>
      <div className="border-t p-5 sm:p-8 lg:border-l lg:border-t-0">
        <h2 className="mb-5 font-semibold">Worth your attention</h2>
        <InsightList insights={insights} plain />
        <p className="text-muted-foreground mt-6 text-[13px]">
          Example company with invented numbers
        </p>
      </div>
    </div>
  );
}

export function AskDemo() {
  const [question, setQuestion] = useState(STARTERS[0] ?? '');
  const reply = useMemo(() => answer(question, ledger, 'USD'), [question]);
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {STARTERS.map((q) => (
          <button
            key={q}
            type="button"
            aria-pressed={q === question}
            onClick={() => setQuestion(q)}
            className="hover:border-primary/50 aria-pressed:border-primary aria-pressed:bg-accent min-h-10 rounded-lg border px-3.5 py-2 text-left text-sm aria-pressed:font-medium"
          >
            {q}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="mt-7 min-h-52 text-lg leading-relaxed">
        <RichText text={reply.text} />
        {!!reply.notes?.length && (
          <p className="text-muted-foreground mt-4 text-sm">{reply.notes.join(' ')}</p>
        )}
      </div>
    </div>
  );
}

export function HireDemo() {
  const [cost, setCost] = useState(4000);
  const { overview } = ledger;
  if (!overview || overview.cash === null) return null;
  const { runwayMonths } = forecast(
    { cash: overview.cash, revenue: overview.revenue, costs: overview.costs },
    [{ id: 'hire', kind: 'monthly_cost', label: '', value: cost * 100, startMonth: 1 }],
    12,
  );
  const shown = runwayMonths ?? 0;
  const now = overview.runwayMonths ?? 1;
  return (
    <div className="bg-card rounded-2xl border p-6 sm:p-8">
      <label className="block">
        <span className="flex items-baseline justify-between gap-4 text-[15px]">
          Hire someone for
          <span className="text-xl font-semibold tabular-nums">
            {money(cost * 100, 'USD')} a month
          </span>
        </span>
        <input
          type="range"
          min={0}
          max={12_000}
          step={250}
          value={cost}
          onChange={(e) => setCost(Number(e.target.value))}
          className="mt-4 h-6 w-full cursor-pointer accent-[hsl(var(--primary))]"
        />
      </label>
      <div className="mt-8 space-y-4" aria-live="polite">
        {[
          { label: 'Now', months: now, color: 'bg-series-base' },
          { label: 'With the hire', months: shown, color: 'bg-series-out' },
        ].map((b) => (
          <div key={b.label}>
            <p className="flex justify-between text-[15px]">
              <span className="text-muted-foreground">{b.label}</span>
              <span className="font-semibold">{formatRunway(b.months)}</span>
            </p>
            <div
              className={`mt-2 h-3 rounded-r transition-[width] ${b.color}`}
              style={{ width: `${Math.min(100, (b.months / now) * 100)}%` }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
