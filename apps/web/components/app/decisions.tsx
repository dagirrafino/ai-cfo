'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { EmptyState, PageHeader, Panel } from '@/components/ui/layout';
import { addDays, addMonths, dayMedium, isValidDay, monthOf, today } from '@/lib/finance/dates';
import { checkDecision, isDue } from '@/lib/finance/decisions';
import { money, moneySigned, parseMoney } from '@/lib/finance/money';
import type { Decision, DecisionMetric } from '@/lib/finance/types';
import { cn, newId } from '@/lib/utils';
import { useWorkspace } from './workspace';

const METRICS: Record<DecisionMetric, string> = {
  revenue: 'Revenue',
  costs: 'Costs',
  net: 'Result',
};
const VERDICTS = {
  better: { label: 'Better than expected', color: 'text-good' },
  as_expected: { label: 'As expected', color: 'text-good' },
  worse: { label: 'Worse than expected', color: 'text-critical' },
};

export function Decisions() {
  const { workspace } = useWorkspace();
  const [editing, setEditing] = useState<Decision | 'new' | null>(null);
  const decisions = [...workspace.decisions].sort((a, b) => (a.date < b.date ? 1 : -1));
  return (
    <>
      <PageHeader
        title="Decisions"
        description="Write down what you expect from a decision. Later you see what it really did."
      >
        <Button onClick={() => setEditing('new')}>
          <Plus /> New decision
        </Button>
      </PageHeader>
      {decisions.length === 0 ? (
        <EmptyState
          title="No decisions yet"
          action={<Button onClick={() => setEditing('new')}>Write one down</Button>}
        >
          A hire, a new price, a campaign. Note what you think it will change, and compare that with
          your real numbers a few months later.
        </EmptyState>
      ) : (
        <div className="space-y-5">
          {decisions.map((d) => (
            <DecisionCard key={d.id} decision={d} onEdit={() => setEditing(d)} />
          ))}
        </div>
      )}
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'New decision' : 'Edit decision'}
      >
        {editing && (
          <DecisionForm
            decision={editing === 'new' ? null : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
    </>
  );
}

function DecisionCard({ decision: d, onEdit }: { decision: Decision; onEdit: () => void }) {
  const { ledger, currency, change } = useWorkspace();
  const [outcome, setOutcome] = useState('');
  const check = checkDecision(d, ledger);
  const due = isDue(d, today());
  const metric = METRICS[d.metric].toLowerCase();
  const largest = Math.max(Math.abs(d.expectedChange), Math.abs(check?.change ?? 0), 1);

  return (
    <Panel>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{d.title}</h2>
          <p className="text-muted-foreground text-sm">
            {dayMedium(d.date)}
            {d.outcome === undefined &&
              `, ${due ? 'ready to review' : `review on ${dayMedium(d.reviewDate)}`}`}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onEdit}>
          Edit
        </Button>
      </div>
      {d.reason && <p className="mt-3 max-w-2xl text-[15px]">{d.reason}</p>}

      <dl className="mt-5 max-w-xl space-y-3 text-sm">
        <Effect
          label="Expected"
          value={d.expectedChange}
          largest={largest}
          currency={currency}
          muted
        />
        {check && (
          <Effect label="Happened" value={check.change} largest={largest} currency={currency} />
        )}
      </dl>
      <p className="text-muted-foreground mt-4 text-sm">
        {check ? (
          <>
            <strong className={cn('font-semibold', VERDICTS[check.verdict].color)}>
              {VERDICTS[check.verdict].label}.
            </strong>{' '}
            Average {metric} went from {money(check.before, currency)} to{' '}
            {money(check.after, currency)} a month, over {check.months} full{' '}
            {check.months === 1 ? 'month' : 'months'} since. Other things may have played a part.
          </>
        ) : (
          'The comparison appears once there is a full month of data before and after this decision.'
        )}
      </p>

      {d.outcome ? (
        <p className="mt-4 border-t pt-4 text-[15px]">
          <span className="font-medium">What you learned:</span> {d.outcome}
        </p>
      ) : (
        due && (
          <form
            className="mt-5 flex flex-col gap-2 border-t pt-5 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (outcome.trim())
                void change((w) => ({
                  ...w,
                  decisions: w.decisions.map((x) =>
                    x.id === d.id ? { ...x, outcome: outcome.trim() } : x,
                  ),
                }));
            }}
          >
            <Input
              value={outcome}
              maxLength={1000}
              onChange={(e) => setOutcome(e.target.value)}
              aria-label="What did you learn?"
              placeholder="What did you learn?"
            />
            <Button type="submit" disabled={!outcome.trim()}>
              Close review
            </Button>
          </form>
        )
      )}
    </Panel>
  );
}

function Effect({
  label,
  value,
  largest,
  currency,
  muted,
}: {
  label: string;
  value: number;
  largest: number;
  currency: string;
  muted?: boolean;
}) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] items-center gap-x-3">
      <dt>{label}</dt>
      <dd className="flex items-center gap-3">
        <span
          className={cn('h-3 min-w-1 rounded-r', muted ? 'bg-series-base' : 'bg-series-in')}
          style={{ width: `${(Math.abs(value) / largest) * 60}%` }}
        />
        <span className="whitespace-nowrap font-medium tabular-nums">
          {moneySigned(value, currency)} a month
        </span>
      </dd>
    </div>
  );
}

function DecisionForm({ decision: d, onDone }: { decision: Decision | null; onDone: () => void }) {
  const { change } = useWorkspace();
  const [title, setTitle] = useState(d?.title ?? '');
  const [reason, setReason] = useState(d?.reason ?? '');
  const [date, setDate] = useState(d?.date ?? today());
  const [metric, setMetric] = useState<DecisionMetric>(d?.metric ?? 'revenue');
  const [isUp, setIsUp] = useState((d?.expectedChange ?? 1) >= 0);
  const [amount, setAmount] = useState(d ? String(Math.abs(d.expectedChange) / 100) : '');
  const [reviewDate, setReviewDate] = useState(
    d?.reviewDate ?? `${addMonths(monthOf(today()), 4)}-05`,
  );
  const [tried, setTried] = useState(false);
  const cents = parseMoney(amount);
  const errors = {
    title: title.trim() ? null : 'Say what you decided',
    amount: cents === null ? 'Enter an amount' : null,
    date: isValidDay(date) ? null : 'Choose a date',
    review: isValidDay(reviewDate) && reviewDate > date ? null : 'Choose a date after the decision',
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (cents === null || Object.values(errors).some(Boolean)) return;
    const next: Decision = {
      ...d,
      id: d?.id ?? newId(),
      title: title.trim(),
      reason: reason.trim(),
      date,
      metric,
      expectedChange: Math.abs(cents) * (isUp ? 1 : -1),
      reviewDate,
    };
    if (
      await change((w) => ({
        ...w,
        decisions: d ? w.decisions.map((x) => (x.id === d.id ? next : x)) : [...w.decisions, next],
      }))
    )
      onDone();
  }
  async function remove() {
    if (
      !d ||
      !(await change((w) => ({ ...w, decisions: w.decisions.filter((x) => x.id !== d.id) })))
    )
      return;
    onDone();
    toast('Decision deleted', {
      action: {
        label: 'Undo',
        onClick: () => void change((w) => ({ ...w, decisions: [...w.decisions, d] })),
      },
    });
  }

  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <Field label="What did you decide?" error={tried ? errors.title : null}>
        <Input
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Raise the monthly price to $49"
        />
      </Field>
      <Field label="Why?">
        <Textarea value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">
          What do you expect to change each month?
        </legend>
        <div className="grid grid-cols-3 gap-2">
          <Select
            aria-label="Figure"
            value={metric}
            onChange={(e) => setMetric(e.target.value as DecisionMetric)}
          >
            {Object.entries(METRICS).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Direction"
            value={isUp ? 'up' : 'down'}
            onChange={(e) => setIsUp(e.target.value === 'up')}
          >
            <option value="up">goes up by</option>
            <option value="down">goes down by</option>
          </Select>
          <Input
            aria-label="Amount per month"
            inputMode="decimal"
            placeholder="1,000"
            value={amount}
            aria-invalid={tried && !!errors.amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        {tried && errors.amount && (
          <p role="alert" className="text-destructive mt-1.5 text-[13px]">
            {errors.amount}
          </p>
        )}
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Decided on" error={tried ? errors.date : null}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Review on" error={tried ? errors.review : null}>
          <Input
            type="date"
            min={isValidDay(date) ? addDays(date, 1) : undefined}
            value={reviewDate}
            onChange={(e) => setReviewDate(e.target.value)}
          />
        </Field>
      </div>
      <div className="flex gap-2 pt-2">
        <Button type="submit" className="flex-1">
          Save
        </Button>
        {d && (
          <Button variant="danger" onClick={remove}>
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}
