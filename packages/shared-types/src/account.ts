export type AccountType = 'checking' | 'savings' | 'credit_card' | 'stripe' | 'cash' | 'other';

export type IntegrationProvider = 'stripe' | 'qbo' | 'xero' | 'plaid' | 'gusto' | 'deel';

export type IntegrationStatus = 'active' | 'expired' | 'revoked' | 'error';

export interface Account {
  id: string;
  workspaceId: string;
  integrationId: string | null;
  providerAccountId: string;
  name: string;
  type: AccountType;
  currency: string;
  currentBalance: number | null;
  availableBalance: number | null;
  mask: string | null;
  lastSyncedAt: string | null;
  isActive: boolean;
}

export interface Integration {
  id: string;
  workspaceId: string;
  provider: IntegrationProvider;
  providerAccountId: string | null;
  status: IntegrationStatus;
  lastSyncedAt: string | null;
  lastError: string | null;
  createdAt: string;
}
