/**
 * Result types for ledger tool functions.
 * The Python services return these shapes; the verification layer relies on
 * the structural contract — particularly `sourceTransactionIds` for citations.
 */

export interface ToolResultBase {
  computedAt: string;
  sourceTransactionIds: string[];
  assumptions: string[];
}

export interface RunwayResult extends ToolResultBase {
  months: number;
  cashBalance: number;
  monthlyBurn: number;
  currency: string;
}

export interface CashBalanceResult extends ToolResultBase {
  total: number;
  byAccount: { accountId: string; accountName: string; balance: number; currency: string }[];
  currency: string;
}

export interface BurnRateResult extends ToolResultBase {
  netBurn: number;
  grossBurn: number;
  periodDays: number;
  currency: string;
}

export interface MRRResult extends ToolResultBase {
  mrr: number;
  arr: number;
  asOfDate: string;
  currency: string;
}

export type MetricSnapshotName =
  | 'runway_months'
  | 'cash_balance'
  | 'net_burn_30d'
  | 'gross_burn_30d'
  | 'mrr'
  | 'arr'
  | 'gross_margin_30d';

export interface MetricSnapshot {
  date: string;
  metricName: MetricSnapshotName;
  value: number;
}
