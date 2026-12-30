'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { today } from '@/lib/finance/dates';
import { CURRENCIES } from '@/lib/finance/money';
import { sampleWorkspace } from '@/lib/finance/sample';
import type { Workspace } from '@/lib/finance/types';
import { fromBackup } from '@/lib/store/backup';
import { useStore } from './workspace';

const REGIONS: Record<string, string> = {
  US: 'USD',
  GB: 'GBP',
  SG: 'SGD',
  ID: 'IDR',
  AU: 'AUD',
  CA: 'CAD',
  CH: 'CHF',
  JP: 'JPY',
  IN: 'INR',
  MY: 'MYR',
  NL: 'EUR',
  DE: 'EUR',
  FR: 'EUR',
  BE: 'EUR',
  ES: 'EUR',
  IT: 'EUR',
  IE: 'EUR',
  AT: 'EUR',
  PT: 'EUR',
  FI: 'EUR',
};
const likelyCurrency = () => {
  try {
    return REGIONS[new Intl.Locale(navigator.language).maximize().region ?? ''] ?? 'USD';
  } catch {
    return 'USD';
  }
};

const emptyWorkspace = (name: string, currency: string): Workspace => ({
  version: 1,
  isSample: false,
  company: { name, currency, balance: null },
  transactions: [],
  rules: [],
  imports: [],
  scenarios: [],
  decisions: [],
  chat: [],
});

export function Start() {
  const { state, replace } = useStore();
  const router = useRouter();
  const wantsExample = useSearchParams().has('example');
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  // Never put the example over somebody's own numbers.
  const hasOwn = state.status === 'ready' && !state.workspace.isSample;
  useEffect(() => setCurrency(likelyCurrency()), []);
  useEffect(() => {
    if (busy.current) return;
    if (hasOwn) router.replace('/dashboard');
    else if (wantsExample) void open(sampleWorkspace(today()), '/dashboard');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasOwn, wantsExample]);

  async function open(workspace: Workspace, path: string) {
    if (busy.current) return;
    busy.current = true;
    if (await replace(workspace)) {
      // Asks the browser not to clear this site's data when space runs low.
      if (!workspace.isSample) void navigator.storage?.persist?.();
      router.replace(path);
    } else busy.current = false;
  }

  if (hasOwn || wantsExample) return null;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-12">
      <Link href="/" className="mb-10 self-start">
        <Logo />
      </Link>
      <h1 className="text-3xl font-semibold tracking-tight">Set up your company</h1>
      <p className="text-muted-foreground mt-2">
        No account needed. What you enter is stored in this browser, not on a server.
      </p>
      <form
        className="mt-8 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return setError('Enter a name. You can change it later.');
          void open(emptyWorkspace(name.trim(), currency), '/import');
        }}
      >
        <Field label="Company name" error={error}>
          <Input
            value={name}
            maxLength={100}
            autoComplete="organization"
            aria-invalid={!!error}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
          />
        </Field>
        <Field label="Currency" hint="The currency of your bank account.">
          <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Button type="submit" size="lg" className="w-full">
          Continue
        </Button>
      </form>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t pt-6 text-sm">
        <button
          type="button"
          onClick={() => void open(sampleWorkspace(today()), '/dashboard')}
          className="text-primary font-medium underline-offset-4 hover:underline"
        >
          Look around an example first
        </button>
        <label className="text-primary cursor-pointer font-medium underline-offset-4 focus-within:underline hover:underline">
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
                await open(fromBackup(await file.text()), '/dashboard');
              } catch (problem) {
                setError(
                  problem instanceof Error ? problem.message : 'This file could not be read.',
                );
              }
            }}
          />
        </label>
      </div>
    </main>
  );
}
