'use client';

import { useTheme } from 'next-themes';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/layout';
import { categoryName } from '@/lib/finance/categories';
import { dayMedium, isValidDay, today } from '@/lib/finance/dates';
import { CURRENCIES, parseMoney } from '@/lib/finance/money';
import type { Workspace } from '@/lib/finance/types';
import { fromBackup, toBackup } from '@/lib/store/backup';
import { loadApiKey, saveApiKey } from '@/lib/store/database';
import { download } from '@/lib/utils';
import { useStore, useWorkspace } from './workspace';

export function SettingsPage() {
  const { workspace } = useWorkspace();
  return (
    <>
      <PageHeader title="Settings" />
      <div className="bg-card divide-y rounded-2xl border">
        <Company key={JSON.stringify(workspace.company)} />
        <Section title="Appearance" text="Follows your device unless you choose.">
          <Theme />
        </Section>
        <Rules />
        <Imports />
        <LanguageModel />
        <Backup />
        <Erase />
      </div>
      <p className="text-muted-foreground mt-6 text-center text-[13px]">
        Version 1.0.0.{' '}
        <Link href="/privacy" className="underline underline-offset-2">
          How your data is handled
        </Link>
      </p>
    </>
  );
}

function Section({
  id,
  title,
  text,
  children,
}: {
  id?: string;
  title: string;
  text: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="grid scroll-mt-20 gap-x-10 gap-y-4 p-5 sm:p-7 md:grid-cols-[1fr_1.5fr]"
    >
      <div>
        <h2 className="font-semibold">{title}</h2>
        <p className="text-muted-foreground mt-1 text-sm">{text}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Company() {
  const { workspace, ledger, change } = useWorkspace();
  const { company } = workspace;
  const [name, setName] = useState(company.name);
  const [currency, setCurrency] = useState(company.currency);
  const [balance, setBalance] = useState(
    company.balance
      ? (company.balance.amount / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })
      : '',
  );
  const [date, setDate] = useState(company.balance?.date ?? ledger.range?.end ?? today());
  const cents = balance.trim() ? parseMoney(balance) : null;
  const balanceError =
    balance.trim() && cents === null ? 'Enter an amount, such as 12,500.00' : null;
  const dateError = isValidDay(date) ? null : 'Choose a date';
  return (
    <Section
      title="Company"
      text="The balance is the starting point for your runway. Add all your accounts together."
    >
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim() || balanceError || dateError) return;
          const saved = await change((w) => ({
            ...w,
            company: {
              name: name.trim(),
              currency,
              balance: cents === null ? null : { amount: cents, date },
            },
          }));
          if (saved) toast.success('Saved');
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <Field label="Name" error={name.trim() ? null : 'Enter a name'}>
            <Input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Currency">
            <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
        </div>
        {currency !== company.currency && (
          <p className="text-muted-foreground text-sm">
            Amounts are not converted. Only the symbol changes.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bank balance" error={balanceError}>
            <Input
              inputMode="decimal"
              value={balance}
              placeholder="12,500.00"
              onChange={(e) => setBalance(e.target.value)}
            />
          </Field>
          <Field label="At the end of" error={dateError}>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Button type="submit">Save</Button>
      </form>
    </Section>
  );
}

function Theme() {
  const { theme, setTheme } = useTheme();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <Select
      aria-label="Appearance"
      className="max-w-xs"
      value={ready ? theme : 'system'}
      onChange={(e) => setTheme(e.target.value)}
    >
      <option value="system">Same as device</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </Select>
  );
}

function Rules() {
  const { workspace, change } = useWorkspace();
  return (
    <Section
      title="Category rules"
      text="Made when you change the category of a transaction and choose to apply it to similar ones."
    >
      {workspace.rules.length === 0 ? (
        <p className="text-muted-foreground text-sm">No rules yet.</p>
      ) : (
        <ul className="divide-y text-sm">
          {workspace.rules.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-4 py-1.5 first:pt-0">
              <span className="min-w-0 truncate">
                “{r.contains}” goes to {categoryName(r.category)}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  void change((w) => ({ ...w, rules: w.rules.filter((x) => x.id !== r.id) }))
                }
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Imports() {
  const { workspace, change } = useWorkspace();
  async function remove(id: string) {
    const before = workspace;
    const saved = await change((w) => ({
      ...w,
      transactions: w.transactions.filter((t) => t.importId !== id),
      imports: w.imports.filter((i) => i.id !== id),
    }));
    if (!saved) return;
    const record = before.imports.find((i) => i.id === id);
    const removed = before.transactions.filter((t) => t.importId === id);
    toast(`${removed.length} transactions removed`, {
      duration: 10_000,
      action: {
        label: 'Undo',
        onClick: () =>
          void change((w) => ({
            ...w,
            transactions: [...w.transactions, ...removed],
            imports: record ? [...w.imports, record] : w.imports,
          })),
      },
    });
  }
  return (
    <Section title="Imported files" text="Removing a file also removes its transactions.">
      {workspace.imports.length === 0 ? (
        <p className="text-muted-foreground text-sm">Nothing imported yet.</p>
      ) : (
        <ul className="divide-y text-sm">
          {workspace.imports.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-4 py-2 first:pt-0">
              <span className="min-w-0">
                <span className="block truncate">{i.fileName}</span>
                <span className="text-muted-foreground text-[13px]">
                  {i.count} transactions, {dayMedium(i.importedAt.slice(0, 10))}
                </span>
              </span>
              <Button variant="ghost" size="sm" onClick={() => void remove(i.id)}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function LanguageModel() {
  const [saved, setSaved] = useState<boolean | null>(null);
  const [key, setKey] = useState('');
  useEffect(() => {
    loadApiKey().then(
      (k) => setSaved(!!k),
      () => setSaved(false),
    );
  }, []);
  async function store(value: string | null) {
    try {
      await saveApiKey(value);
      setSaved(!!value);
      setKey('');
      toast.success(value ? 'Language model connected' : 'Key removed');
    } catch {
      toast.error('The key could not be saved.');
    }
  }
  return (
    <Section
      id="model"
      title="Language model"
      text="Optional. For questions the built-in answers don't understand. It uses your own Anthropic API key, and Anthropic charges you for what you use."
    >
      {saved ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[15px]">A key is stored in this browser.</p>
          <Button variant="outline" onClick={() => void store(null)}>
            Remove the key
          </Button>
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (key.trim()) void store(key.trim());
          }}
        >
          <Field
            label="Anthropic API key"
            hint="With a key, your questions and the transactions needed to answer them go from your browser straight to Anthropic. The key stays in this browser and is not part of a backup. Don't use this on a shared computer."
          >
            <Input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
          </Field>
          <Button type="submit" variant="outline" disabled={!key.trim()}>
            Connect
          </Button>
        </form>
      )}
    </Section>
  );
}

function Backup() {
  const { workspace, change } = useWorkspace();
  const { replace } = useStore();
  const [found, setFound] = useState<Workspace | null>(null);
  return (
    <Section
      id="backup"
      title="Backup"
      text="Your data is only in this browser. It is lost if you clear your browsing data, and Safari may clear it after a week without a visit. Use a backup to move to another device too."
    >
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={async () => {
            download(`ai-cfo-backup-${today()}.json`, toBackup(workspace), 'application/json');
            await change((w) => ({ ...w, lastBackupAt: new Date().toISOString() }));
          }}
        >
          Download a backup
        </Button>
        <Button asChild variant="outline">
          <label className="focus-within:ring-ring cursor-pointer focus-within:ring-2">
            Restore a backup
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                try {
                  setFound(fromBackup(await file.text()));
                } catch (error) {
                  toast.error(
                    error instanceof Error ? error.message : 'This file could not be read.',
                  );
                }
              }}
            />
          </label>
        </Button>
      </div>
      <p className="text-muted-foreground mt-3 text-sm">
        {workspace.lastBackupAt
          ? `Last backup: ${dayMedium(workspace.lastBackupAt.slice(0, 10))}.`
          : 'No backup made yet.'}{' '}
        The file is not encrypted, so keep it somewhere private.
      </p>
      <Dialog
        open={found !== null}
        onClose={() => setFound(null)}
        title="Replace what is here?"
        description={
          found
            ? `The backup of ${found.company.name} has ${found.transactions.length} transactions. It takes the place of the ${workspace.transactions.length} you have now.`
            : undefined
        }
      >
        <div className="flex gap-2">
          <Button
            className="flex-1"
            onClick={async () => {
              if (found && (await replace(found))) toast.success('Backup restored');
              setFound(null);
            }}
          >
            Replace
          </Button>
          <Button variant="outline" onClick={() => setFound(null)}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </Section>
  );
}

function Erase() {
  const { erase } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <Section
      title="Delete everything"
      text="Removes all data and the API key from this browser. There is no copy anywhere else."
    >
      <Button variant="danger" onClick={() => setOpen(true)}>
        Delete all data
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Delete all data?"
        description="This can't be undone. Download a backup first if you may want it again."
      >
        <div className="flex gap-2">
          <Button variant="danger" className="flex-1" onClick={() => void erase()}>
            Delete all data
          </Button>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </Section>
  );
}
