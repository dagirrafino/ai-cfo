'use client';

import { CircleCheck, FileUp, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { EmptyState, PageHeader, Panel } from '@/components/ui/layout';
import { categorize, categoryName } from '@/lib/finance/categories';
import { dayMedium } from '@/lib/finance/dates';
import { cashAt } from '@/lib/finance/ledger';
import { money, moneyExact, parseMoney } from '@/lib/finance/money';
import type { BalanceAnchor, Transaction } from '@/lib/finance/types';
import { decodeFile, parseCsv } from '@/lib/import/csv';
import {
  type Field as Column,
  type Mapping,
  readRows,
  readStatement,
  type Statement,
  withoutKnown,
} from '@/lib/import/statement';
import { cn, download, newId } from '@/lib/utils';
import { useWorkspace } from './workspace';

const MAX_BYTES = 10 * 1024 * 1024;
const TEMPLATE =
  'Date,Description,Amount\n2026-01-05,Client payment,2500.00\n2026-01-07,Office rent,-890.00\n';

const COLUMNS: { field: Column; label: string }[] = [
  { field: 'date', label: 'Date' },
  { field: 'description', label: 'Description' },
  { field: 'amount', label: 'Amount' },
  { field: 'debit', label: 'Money out' },
  { field: 'credit', label: 'Money in' },
  { field: 'direction', label: 'In or out' },
  { field: 'balance', label: 'Balance' },
];

const plural = (n: number, one: string) =>
  `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;

export function Import() {
  const { workspace } = useWorkspace();
  const [file, setFile] = useState<{ name: string; statement: Statement } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  if (workspace.isSample) {
    return (
      <>
        <PageHeader title="Import a statement" />
        <EmptyState
          title="This is an example company"
          action={
            <Button asChild>
              <Link href="/start">Set up my company</Link>
            </Button>
          }
        >
          Set up your own first, so that your numbers don&apos;t mix with the example.
        </EmptyState>
      </>
    );
  }

  async function read(selected: File | undefined) {
    if (!selected) return;
    setError(null);
    if (selected.size > MAX_BYTES)
      return setError('This file is larger than 10 MB. Export a shorter period.');
    if (/\.(?:xlsx?|pdf|ods|numbers)$/i.test(selected.name)) {
      return setError(
        'This is not a CSV file. Choose CSV when you download the statement, or save the spreadsheet as CSV.',
      );
    }
    const statement = readStatement(parseCsv(decodeFile(await selected.arrayBuffer())));
    if (statement.rows.length === 0) return setError('This file has no rows in it.');
    setFile({ name: selected.name, statement });
  }

  if (file)
    return (
      <Review
        key={file.name}
        fileName={file.name}
        statement={file.statement}
        onCancel={() => setFile(null)}
      />
    );

  return (
    <>
      <PageHeader
        title="Import a statement"
        description="Download a CSV file from your online bank. The file is read here, on your device, and is not uploaded."
      />
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void read(e.dataTransfer.files[0]);
        }}
        className={cn(
          'bg-card focus-within:border-primary hover:border-primary/60 flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 text-center transition-colors',
          over && 'border-primary bg-accent',
        )}
      >
        <FileUp className="text-primary size-8" />
        <span className="mt-4 text-lg font-semibold">Drop your CSV file here</span>
        <span className="text-muted-foreground mt-1 text-[15px]">or click to choose one</span>
        <input
          type="file"
          accept=".csv,.txt,.tsv,text/csv,text/plain"
          className="sr-only"
          onChange={(e) => {
            void read(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-destructive mt-4 flex items-start gap-2 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
      <div className="mt-8 grid gap-6 text-[15px] md:grid-cols-2">
        <div>
          <h2 className="font-semibold">What works best</h2>
          <p className="text-muted-foreground mt-1.5">
            Take at least three full months. Averages and regular payments get more reliable with
            every month you add. You can import the same period twice, as payments that are already
            there are skipped.
          </p>
        </div>
        <div>
          <h2 className="font-semibold">No CSV from your bank?</h2>
          <p className="text-muted-foreground mt-1.5">
            Any table with a date, a description and an amount will do. Use a minus sign for money
            that goes out.{' '}
            <button
              type="button"
              className="text-primary font-medium underline-offset-4 hover:underline"
              onClick={() => download('template.csv', TEMPLATE, 'text/csv')}
            >
              Download a template
            </button>
          </p>
        </div>
      </div>
    </>
  );
}

function Review({
  fileName,
  statement,
  onCancel,
}: {
  fileName: string;
  statement: Statement;
  onCancel: () => void;
}) {
  const { workspace, currency, change } = useWorkspace();
  const router = useRouter();
  const [mapping, setMapping] = useState<Mapping>(statement.mapping);
  const [typedBalance, setTypedBalance] = useState('');
  const [useStatementBalance, setUseStatementBalance] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [showColumns, setShowColumns] = useState(
    () => readRows({ rows: statement.rows, mapping: statement.mapping }).drafts.length === 0,
  );

  const result = useMemo(() => {
    const read = readRows({ rows: statement.rows, mapping });
    const { fresh, known } = withoutKnown(read.drafts, workspace.transactions);
    const transactions = fresh.map((d): Transaction => ({
      ...d,
      id: newId(),
      category: categorize(d.description, d.amount, workspace.rules),
    }));
    const dates = transactions.map((t) => t.date).sort();
    return { ...read, known, transactions, first: dates[0], last: dates[dates.length - 1] };
  }, [statement, mapping, workspace]);

  const { transactions, known, skipped, balance: found, currencies, first, last } = result;
  const anchor = workspace.company.balance;
  const counted =
    found && anchor
      ? cashAt([...workspace.transactions, ...transactions], anchor, found.date)
      : null;
  const matches = counted !== null && counted === found?.amount;
  const takesFound = useStatementBalance ?? !anchor;
  const typed = typedBalance ? parseMoney(typedBalance) : null;
  const typedError = typedBalance && typed === null ? 'Enter an amount, such as 12,500.00' : null;
  const otherCurrency = currencies.find((c) => c !== currency);
  const { columns } = mapping;
  const complete =
    columns.date !== undefined &&
    (columns.amount !== undefined || columns.debit !== undefined || columns.credit !== undefined);

  const setColumn = (field: Column, value: string) =>
    setMapping((m) => {
      const next = { ...m.columns };
      if (value === '') delete next[field];
      else next[field] = Number(value);
      return { ...m, columns: next };
    });

  async function save() {
    setSaving(true);
    const importId = newId();
    let balance: BalanceAnchor | null = anchor;
    if (found && !matches && takesFound) balance = found;
    else if (!found && !anchor && typed !== null && last) balance = { date: last, amount: typed };
    const ok = await change((w) => ({
      ...w,
      company: { ...w.company, balance },
      transactions: [...w.transactions, ...transactions.map((t) => ({ ...t, importId }))],
      imports: [
        ...w.imports,
        {
          id: importId,
          fileName,
          importedAt: new Date().toISOString(),
          count: transactions.length,
        },
      ],
    }));
    if (!ok) return setSaving(false);
    toast.success(`${plural(transactions.length, 'transaction')} imported`);
    router.push('/dashboard');
  }

  return (
    <>
      <PageHeader title="Check the import" description={fileName}>
        <Button variant="outline" onClick={onCancel}>
          Choose another file
        </Button>
      </PageHeader>

      <div className="space-y-6">
        <Panel>
          {transactions.length > 0 && first && last ? (
            <div className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
              <Fact
                label={`${dayMedium(first)} to ${dayMedium(last)}`}
                value={plural(transactions.length, 'new transaction')}
              />
              <Fact
                label="Money in"
                value={money(
                  transactions.reduce((s, t) => s + Math.max(0, t.amount), 0),
                  currency,
                )}
              />
              <Fact
                label="Money out"
                value={money(
                  transactions.reduce((s, t) => s - Math.min(0, t.amount), 0),
                  currency,
                )}
              />
            </div>
          ) : (
            <p className="text-[15px]">
              {!complete
                ? 'Choose which column holds the date and which holds the amount.'
                : known > 0
                  ? 'Everything in this file has been imported before.'
                  : 'No transactions found. Check the columns below.'}
            </p>
          )}
          {(known > 0 || skipped.length > 0) && (
            <p className="text-muted-foreground mt-4 border-t pt-4 text-sm">
              {known > 0 && `${plural(known, 'row')} skipped because they were imported before. `}
              {skipped.length > 0 &&
                `${plural(skipped.length, 'row')} left out: ${[...new Set(skipped.map((s) => s.reason.toLowerCase()))].join(', ')} (${skipped.length > 1 ? 'first in row' : 'row'} ${skipped[0]?.row}).`}
            </p>
          )}
        </Panel>

        {otherCurrency && (
          <p className="border-warning/50 bg-card flex items-start gap-2 rounded-xl border px-4 py-3 text-sm">
            <TriangleAlert className="text-warning mt-0.5 size-4 shrink-0" />
            <span>
              This file has amounts in {otherCurrency}, but your company uses {currency}. Amounts
              are not converted. Change the currency in{' '}
              <Link href="/settings" className="font-medium underline">
                Settings
              </Link>
              , or import only {currency} rows.
            </span>
          </p>
        )}

        {transactions.length > 2 &&
          transactions.every((t) => t.amount > 0) &&
          !mapping.flipSign && (
            <div className="border-warning/50 bg-card flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm">
              <span className="flex items-start gap-2">
                <TriangleAlert className="text-warning mt-0.5 size-4 shrink-0" />
                Every amount in this file counts as money in. Card statements often leave out the
                minus.
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMapping({ ...mapping, flipSign: true })}
              >
                These are payments
              </Button>
            </div>
          )}

        {statement.dateOrderUnsure && mapping.dateOrder !== 'ymd' && first && (
          <Panel title="Are these dates right?">
            <p className="text-muted-foreground mb-3 text-[15px]">
              The file could mean day first or month first. Now it reads from {dayMedium(first)} to{' '}
              {dayMedium(last ?? first)}.
            </p>
            <div className="flex gap-2">
              {(['dmy', 'mdy'] as const).map((order) => (
                <Button
                  key={order}
                  variant={mapping.dateOrder === order ? 'primary' : 'outline'}
                  aria-pressed={mapping.dateOrder === order}
                  onClick={() => setMapping({ ...mapping, dateOrder: order })}
                >
                  {order === 'dmy' ? 'Day first' : 'Month first'}
                </Button>
              ))}
            </div>
          </Panel>
        )}

        {transactions.length > 0 && (
          <Panel title="Bank balance">
            {found && matches ? (
              <p className="flex items-center gap-2 text-[15px]">
                <CircleCheck className="text-good size-5" />
                The balance adds up: {moneyExact(found.amount, currency)} on {dayMedium(found.date)}
                .
              </p>
            ) : found ? (
              <label className="flex cursor-pointer items-start gap-3 text-[15px]">
                <input
                  type="checkbox"
                  checked={takesFound}
                  onChange={(e) => setUseStatementBalance(e.target.checked)}
                  className="mt-1 size-4 accent-[hsl(var(--primary))]"
                />
                <span>
                  Use the balance in this file: {moneyExact(found.amount, currency)} on{' '}
                  {dayMedium(found.date)}
                  {counted !== null && (
                    <span className="text-muted-foreground mt-1 block text-sm">
                      From the balance you have now I get {moneyExact(counted, currency)}. Leave
                      this off if the file is from a second account, and add its balance to yours in
                      Settings.
                    </span>
                  )}
                </span>
              </label>
            ) : anchor ? (
              <p className="text-muted-foreground text-[15px]">
                Counted from {moneyExact(anchor.amount, currency)} on {dayMedium(anchor.date)}.
              </p>
            ) : (
              <Field
                label={`Balance at the end of ${last ? dayMedium(last) : 'the last day'}`}
                hint="This file has no balance in it. Without one there is no runway. You can also add it later in Settings."
                error={typedError}
                className="max-w-sm"
              >
                <Input
                  inputMode="decimal"
                  value={typedBalance}
                  onChange={(e) => setTypedBalance(e.target.value)}
                  placeholder="12,500.00"
                  aria-invalid={!!typedError}
                />
              </Field>
            )}
          </Panel>
        )}

        <Panel>
          <details
            open={showColumns || !complete}
            onToggle={(e) => setShowColumns(e.currentTarget.open)}
          >
            <summary className="cursor-pointer text-base font-semibold">Columns</summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {COLUMNS.map(({ field, label }) => (
                <Field key={field} label={label}>
                  <Select
                    value={columns[field] ?? ''}
                    onChange={(e) => setColumn(field, e.target.value)}
                  >
                    <option value="">Not in this file</option>
                    {statement.header.map((h, i) => (
                      <option key={i} value={i}>
                        {h}
                      </option>
                    ))}
                  </Select>
                </Field>
              ))}
              <Field label="Decimals">
                <Select
                  value={mapping.decimal}
                  onChange={(e) =>
                    setMapping({ ...mapping, decimal: e.target.value as Mapping['decimal'] })
                  }
                >
                  <option value=".">1,234.56</option>
                  <option value=",">1.234,56</option>
                </Select>
              </Field>
            </div>
            <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={mapping.flipSign}
                onChange={(e) => setMapping({ ...mapping, flipSign: e.target.checked })}
                className="size-4 accent-[hsl(var(--primary))]"
              />
              Swap money in and money out, for card statements that show purchases without a minus
            </label>
          </details>
        </Panel>

        {transactions.length > 0 && (
          <Panel title="First rows" aside="You can change categories later">
            <ul className="divide-y text-sm">
              {transactions.slice(0, 8).map((t) => (
                <li key={t.id} className="flex items-baseline gap-4 py-2.5">
                  <span className="text-muted-foreground w-24 shrink-0">{dayMedium(t.date)}</span>
                  <span className="min-w-0 flex-1 truncate">{t.description}</span>
                  <span className="text-muted-foreground hidden w-44 shrink-0 sm:block">
                    {categoryName(t.category)}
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
        )}

        <Button
          size="lg"
          onClick={save}
          disabled={saving || !transactions.length || !!typedError}
          className="w-full sm:w-auto"
        >
          {transactions.length
            ? `Import ${plural(transactions.length, 'transaction')}`
            : 'Nothing to import'}
        </Button>
      </div>
    </>
  );
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div>
    <p className="text-xl font-semibold tracking-tight">{value}</p>
    <p className="text-muted-foreground text-sm">{label}</p>
  </div>
);
