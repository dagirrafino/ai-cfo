'use client';

import { Download, Plus, Search, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/field';
import { EmptyState, PageHeader } from '@/components/ui/layout';
import {
  CATEGORIES,
  CATEGORY_IDS,
  type CategoryId,
  categorize,
  categoryName,
} from '@/lib/finance/categories';
import { dayMedium, dayShort, isValidDay, today } from '@/lib/finance/dates';
import { merchantOf } from '@/lib/finance/merchant';
import { moneyExact, parseMoney } from '@/lib/finance/money';
import type { Transaction } from '@/lib/finance/types';
import { csvCell } from '@/lib/import/csv';
import { cn, download, newId } from '@/lib/utils';
import { NoData } from './no-data';
import { useWorkspace } from './workspace';

const PAGE = 100;
type Sort = 'newest' | 'oldest' | 'largest';

export function Transactions() {
  const { workspace, ledger, currency, change } = useWorkspace();
  const router = useRouter();
  const params = useSearchParams();
  const [editing, setEditing] = useState<Transaction | 'new' | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [sort, setSort] = useState<Sort>('newest');

  const linked = params.get('q') ?? '';
  const [text, setText] = useState(linked);
  useEffect(() => setText(linked), [linked]);
  const category = CATEGORY_IDS.find((id) => id === params.get('category'));
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const filtered = !!(text || category || from || to);

  // Filters live in the address, so links from other pages and Back work.
  const setFilter = (next: Record<string, string>) => {
    const query = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value) query.set(key, value);
      else query.delete(key);
    }
    setLimit(PAGE);
    router.replace(`/transactions${query.size ? `?${query}` : ''}`, { scroll: false });
  };

  const found = useMemo(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    const list = ledger.transactions.filter((t) => {
      if ((category && t.category !== category) || (from && t.date < from) || (to && t.date > to))
        return false;
      if (!words.length) return true;
      const target =
        `${t.description} ${merchantOf(t.description)} ${categoryName(t.category)} ${(Math.abs(t.amount) / 100).toFixed(2)}`.toLowerCase();
      return words.every((w) => target.includes(w));
    });
    if (sort === 'largest') return list.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
    return sort === 'newest' ? list.reverse() : list;
  }, [ledger, text, category, from, to, sort]);
  const total = found.reduce((sum, t) => sum + t.amount, 0);

  async function setCategory(t: Transaction, next: CategoryId) {
    const saved = await change((w) => ({
      ...w,
      transactions: w.transactions.map((x) =>
        x.id === t.id ? { ...x, category: next, categoryLocked: true } : x,
      ),
    }));
    if (!saved) return;
    const merchant = merchantOf(t.description);
    const similar = workspace.transactions.filter(
      (x) =>
        x.id !== t.id &&
        !x.categoryLocked &&
        x.category !== next &&
        x.description.toLowerCase().includes(merchant.toLowerCase()),
    ).length;
    toast(`Moved to ${categoryName(next)}`, {
      duration: 8_000,
      action: {
        label: similar ? `Same for ${similar} more` : `Always for ${merchant}`,
        onClick: () => void addRule(merchant, next),
      },
    });
  }

  async function addRule(merchant: string, next: CategoryId) {
    const saved = await change((w) => {
      const rules = [
        { id: newId(), contains: merchant, category: next },
        ...w.rules.filter((r) => r.contains.toLowerCase() !== merchant.toLowerCase()),
      ];
      return {
        ...w,
        rules,
        transactions: w.transactions.map((x) =>
          !x.categoryLocked && x.description.toLowerCase().includes(merchant.toLowerCase())
            ? { ...x, category: categorize(x.description, x.amount, rules) }
            : x,
        ),
      };
    });
    if (saved) toast.success(`${merchant} now always goes to ${categoryName(next)}`);
  }

  function exportCsv() {
    const rows = found.map((t) => [
      t.date,
      t.description,
      (t.amount / 100).toFixed(2),
      categoryName(t.category),
    ]);
    const csv = [['Date', 'Description', 'Amount', 'Category'], ...rows]
      .map((r) =>
        r.map((cell, i) => csvCell(i === 2 && cell !== 'Amount' ? Number(cell) : cell)).join(','),
      )
      .join('\r\n');
    download(`transactions-${today()}.csv`, `\uFEFF${csv}`, 'text/csv');
  }

  return (
    <>
      <PageHeader title="Transactions">
        <Button variant="outline" onClick={exportCsv} disabled={!found.length}>
          <Download /> Export
        </Button>
        <Button onClick={() => setEditing('new')}>
          <Plus /> Add
        </Button>
      </PageHeader>

      {!ledger.range ? (
        <NoData />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-[1fr_auto_auto_auto_auto]">
            <div className="relative col-span-2 md:col-span-1">
              <Search className="text-muted-foreground pointer-events-none absolute left-3 top-3 size-4" />
              <Input
                type="search"
                className="pl-9"
                placeholder="Search by name or amount"
                aria-label="Search transactions"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setLimit(PAGE);
                }}
                onBlur={() => text !== linked && setFilter({ q: text })}
              />
            </div>
            <Select
              aria-label="Category"
              value={category ?? ''}
              onChange={(e) => setFilter({ category: e.target.value })}
            >
              <option value="">All categories</option>
              <CategoryOptions />
            </Select>
            <Select
              aria-label="Order"
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="largest">Largest first</option>
            </Select>
            <Input
              type="date"
              aria-label="From"
              value={from}
              onChange={(e) => setFilter({ from: e.target.value })}
            />
            <Input
              type="date"
              aria-label="Until"
              value={to}
              onChange={(e) => setFilter({ to: e.target.value })}
            />
          </div>
          <div className="text-muted-foreground mb-3 flex min-h-8 items-center justify-between gap-4 text-sm">
            <p aria-live="polite">
              {found.length.toLocaleString('en-US')}{' '}
              {found.length === 1 ? 'transaction' : 'transactions'}, together{' '}
              <span className="text-foreground font-medium">{moneyExact(total, currency)}</span>
            </p>
            {filtered && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setText('');
                  setFilter({ q: '', category: '', from: '', to: '' });
                }}
              >
                <X /> Clear filters
              </Button>
            )}
          </div>

          {!found.length ? (
            <EmptyState title="Nothing matches">Try fewer words or a longer period.</EmptyState>
          ) : (
            <ul className="bg-card divide-y rounded-2xl border">
              {found.slice(0, limit).map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-4 py-2.5 text-sm sm:px-5">
                  <button
                    type="button"
                    onClick={() => setEditing(t)}
                    className="hover:text-primary flex min-h-10 min-w-0 flex-1 items-center gap-4 rounded text-left"
                  >
                    <span className="text-muted-foreground hidden w-24 shrink-0 sm:block">
                      {dayMedium(t.date)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate">
                        <span className="sr-only">Edit </span>
                        {t.description}
                      </span>
                      <span className="text-muted-foreground block truncate text-[13px] sm:hidden">
                        {dayShort(t.date)}, {categoryName(t.category)}
                      </span>
                    </span>
                  </button>
                  <Select
                    aria-label={`Category of ${t.description}`}
                    value={t.category}
                    onChange={(e) => void setCategory(t, e.target.value as CategoryId)}
                    className="text-muted-foreground hover:border-border hidden h-8 w-48 shrink-0 border-transparent bg-transparent sm:block"
                  >
                    <CategoryOptions />
                  </Select>
                  <span
                    className={cn(
                      'shrink-0 text-right font-medium tabular-nums sm:w-28',
                      t.amount > 0 && 'text-good',
                    )}
                  >
                    {moneyExact(t.amount, currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {found.length > limit && (
            <Button
              variant="outline"
              className="mx-auto mt-5 flex"
              onClick={() => setLimit(limit + PAGE * 2)}
            >
              Show more
            </Button>
          )}
        </>
      )}
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add a transaction' : 'Edit transaction'}
      >
        {editing && (
          <TransactionForm
            transaction={editing === 'new' ? null : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
    </>
  );
}

const GROUPS = [
  ['Income', ['revenue']],
  ['Costs', ['direct', 'operating', 'tax', 'owner']],
  ['Not income or costs', ['funding', 'transfer']],
] as const;

export const CategoryOptions = () =>
  GROUPS.map(([label, kinds]) => (
    <optgroup key={label} label={label}>
      {CATEGORIES.filter((c) => (kinds as readonly string[]).includes(c.kind)).map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </optgroup>
  ));

function TransactionForm({
  transaction: t,
  onDone,
}: {
  transaction: Transaction | null;
  onDone: () => void;
}) {
  const { workspace, change } = useWorkspace();
  const [description, setDescription] = useState(t?.description ?? '');
  const [date, setDate] = useState(t?.date ?? today());
  const [amount, setAmount] = useState(t ? (Math.abs(t.amount) / 100).toFixed(2) : '');
  const [isIn, setIsIn] = useState((t?.amount ?? -1) > 0);
  const [category, setCategory] = useState<CategoryId | ''>(t?.category ?? '');
  const [tried, setTried] = useState(false);

  const cents = parseMoney(amount);
  const errors = {
    description: description.trim() ? null : 'Enter a description',
    date: isValidDay(date) ? null : 'Choose a date',
    amount: cents ? null : 'Enter an amount',
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (errors.description || errors.date || !cents) return;
    const signed = Math.abs(cents) * (isIn ? 1 : -1);
    const next: Transaction = {
      ...t,
      id: t?.id ?? newId(),
      description: description.trim(),
      date,
      amount: signed,
      category: category || categorize(description, signed, workspace.rules),
      ...(category && category !== t?.category ? { categoryLocked: true } : {}),
    };
    const saved = await change((w) => ({
      ...w,
      transactions: t
        ? w.transactions.map((x) => (x.id === t.id ? next : x))
        : [...w.transactions, next],
    }));
    if (saved) onDone();
  }

  async function remove() {
    if (
      !t ||
      !(await change((w) => ({ ...w, transactions: w.transactions.filter((x) => x.id !== t.id) })))
    )
      return;
    onDone();
    toast('Transaction deleted', {
      action: {
        label: 'Undo',
        onClick: () => void change((w) => ({ ...w, transactions: [...w.transactions, t] })),
      },
    });
  }

  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <Field label="Description" error={tried ? errors.description : null}>
        <Input
          value={description}
          maxLength={500}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Direction</legend>
        {[false, true].map((value) => (
          <label
            key={String(value)}
            className="has-[:checked]:border-primary has-[:checked]:bg-accent has-[:focus-visible]:ring-ring flex h-10 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium has-[:focus-visible]:ring-2"
          >
            <input
              type="radio"
              name="direction"
              className="sr-only"
              checked={isIn === value}
              onChange={() => setIsIn(value)}
            />
            {value ? 'Money in' : 'Money out'}
          </label>
        ))}
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount" error={tried ? errors.amount : null}>
          <Input
            inputMode="decimal"
            value={amount}
            placeholder="0.00"
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field label="Date" error={tried ? errors.date : null}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
      <Field label="Category">
        <Select value={category} onChange={(e) => setCategory(e.target.value as CategoryId)}>
          {!t && <option value="">Choose for me</option>}
          <CategoryOptions />
        </Select>
      </Field>
      <div className="flex gap-2 pt-2">
        <Button type="submit" className="flex-1">
          Save
        </Button>
        {t && (
          <Button variant="danger" onClick={remove}>
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}
