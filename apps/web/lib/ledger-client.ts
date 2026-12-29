/**
 * Typed HTTP client for the Python ledger service.
 *
 * Falls back gracefully when LEDGER_SERVICE_URL is localhost (dev without
 * the Python service running) - callers should handle null returns.
 */

import { serverEnv } from '@/lib/env';

// serverEnv is a validated object (not a function) - access properties directly.

export interface CashBalanceResult {
  total: number;
  by_account: { account_id: string; account_name: string; balance: number; currency: string }[];
  currency: string;
  computed_at: string;
  assumptions: string[];
}

export interface BurnRateResult {
  net_burn: number;
  gross_burn: number;
  period_days: number;
  currency: string;
  computed_at: string;
  assumptions: string[];
}

export interface MRRResult {
  mrr: number;
  arr: number;
  as_of_date: string;
  currency: string;
  computed_at: string;
  assumptions: string[];
}

export interface RunwayResult {
  months: number;
  cash_balance: number;
  monthly_burn: number;
  currency: string;
  computed_at: string;
  assumptions: string[];
}

export interface DashboardMetrics {
  cash_balance: CashBalanceResult;
  burn: BurnRateResult;
  mrr: MRRResult;
  runway: RunwayResult;
}

export interface AccountOut {
  id: string;
  name: string;
  type: string;
  currency: string;
  current_balance: number | null;
}

export interface IngestSummary {
  upload_id: string;
  imported: number;
  skipped: number;
  duplicate: number;
  date_from: string | null;
  date_to: string | null;
  errors: string[];
}

function ledgerUrl(path: string): string {
  const base = serverEnv.LEDGER_SERVICE_URL ?? 'http://localhost:8001';
  return `${base}${path}`;
}

function headers(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-internal-api-key': serverEnv.INTERNAL_API_KEY ?? '',
  };
}

async function get<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(ledgerUrl(path), {
      headers: headers(),
      next: { revalidate: 60 }, // cache 60 s
    });
    if (!res.ok) return null;
    return res.json() as Promise<T>;
  } catch {
    return null;
  }
}

export const ledgerClient = {
  getDashboardMetrics: (workspaceId: string) =>
    get<DashboardMetrics>(`/internal/ledger/dashboard/${workspaceId}`),

  getRunway: (workspaceId: string) =>
    get<RunwayResult>(`/internal/ledger/runway/${workspaceId}`),

  getBurn: (workspaceId: string) =>
    get<BurnRateResult>(`/internal/ledger/burn/${workspaceId}`),

  getMrr: (workspaceId: string) =>
    get<MRRResult>(`/internal/ledger/mrr/${workspaceId}`),

  getCashBalance: (workspaceId: string) =>
    get<CashBalanceResult>(`/internal/ledger/cash-balance/${workspaceId}`),

  listAccounts: (workspaceId: string) =>
    get<AccountOut[]>(`/internal/ledger/accounts/${workspaceId}`),

  createAccount: async (body: {
    workspace_id: string;
    name: string;
    type?: string;
    currency?: string;
  }): Promise<AccountOut | null> => {
    try {
      const res = await fetch(ledgerUrl('/internal/ledger/accounts'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-api-key': serverEnv.INTERNAL_API_KEY ?? '',
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) return null;
      return res.json() as Promise<AccountOut>;
    } catch {
      return null;
    }
  },

  ingestCsv: async (formData: FormData): Promise<IngestSummary | null> => {
    try {
      const res = await fetch(ledgerUrl('/internal/ledger/ingest/csv'), {
        method: 'POST',
        headers: { 'x-internal-api-key': serverEnv.INTERNAL_API_KEY ?? '' },
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(JSON.stringify(err));
      }
      return res.json() as Promise<IngestSummary>;
    } catch (e) {
      console.error('[ledger-client] ingestCsv error', e);
      return null;
    }
  },
};
