export interface Transaction {
  id: string;
  workspaceId: string;
  accountId: string;
  providerTransactionId: string | null;
  date: string; // YYYY-MM-DD
  postedAt: string | null;
  amount: number;
  currency: string;
  description: string | null;
  merchant: string | null;
  categoryId: string | null;
  isRecurring: boolean;
  isPending: boolean;
  isTransfer: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  workspaceId: string | null;
  name: string;
  parentId: string | null;
  type: 'income' | 'expense' | 'transfer' | 'cogs';
  isSystem: boolean;
  color: string | null;
}
