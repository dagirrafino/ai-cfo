import type { CategoryId } from './categories';

/** A calendar day, "2026-10-31". */
export type Day = string;
/** A calendar month, "2026-10". */
export type Month = string;
/** Money in hundredths of the workspace currency, always an integer. */
export type Cents = number;

export interface Transaction {
  id: string;
  date: Day;
  description: string;
  /** Positive is money in, negative is money out. */
  amount: Cents;
  category: CategoryId;
  /** True once a person has chosen the category, so rules leave it alone. */
  categoryLocked?: boolean;
  importId?: string;
}

/** The bank balance at the end of a day. Every other balance follows from it. */
export interface BalanceAnchor {
  date: Day;
  amount: Cents;
}

export interface Company {
  name: string;
  currency: string;
  balance: BalanceAnchor | null;
}

export interface CategoryRule {
  id: string;
  /** Matches when the description contains this text. */
  contains: string;
  category: CategoryId;
}

export interface ImportRecord {
  id: string;
  fileName: string;
  importedAt: string;
  count: number;
}

export type AdjustmentKind =
  | 'monthly_cost'
  | 'monthly_saving'
  | 'monthly_revenue'
  | 'revenue_growth'
  | 'one_off_cost'
  | 'one_off_income';

export interface Adjustment {
  id: string;
  kind: AdjustmentKind;
  label: string;
  /** Cents, or a percentage per month for revenue_growth. */
  value: number;
  /** 1 is the first month of the forecast. */
  startMonth: number;
}

export interface Scenario {
  id: string;
  name: string;
  adjustments: Adjustment[];
}

export type DecisionMetric = 'revenue' | 'costs' | 'net';

export interface Decision {
  id: string;
  title: string;
  reason: string;
  date: Day;
  metric: DecisionMetric;
  /** Expected change per month in cents, signed. */
  expectedChange: Cents;
  reviewDate: Day;
  /** What the person concluded, once reviewed. */
  outcome?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  /** Key figures are wrapped in **double asterisks**. */
  text: string;
  sources?: { label: string; href: string }[];
  notes?: string[];
  suggestions?: string[];
}

export interface Workspace {
  version: 1;
  isSample: boolean;
  company: Company;
  transactions: Transaction[];
  rules: CategoryRule[];
  imports: ImportRecord[];
  scenarios: Scenario[];
  decisions: Decision[];
  chat: ChatMessage[];
  lastBackupAt?: string;
}
