export type Vertical = 'saas' | 'agency' | 'ecommerce' | 'creator' | 'other';

export type Plan = 'free' | 'starter' | 'pro' | 'business';

export type WorkspaceRole = 'owner' | 'admin' | 'viewer';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  vertical: Vertical | null;
  baseCurrency: string;
  fiscalYearStartMonth: number;
  plan: Plan;
  trialEndsAt: string | null;
  createdAt: string;
}
