/**
 * Supabase Database type definition — Phase 1.
 *
 * Hand-authored to match the SQL migrations. Regenerate from Phase 2 with:
 *   npx supabase gen types typescript --linked > packages/shared-types/src/database.ts
 *
 * IMPORTANT: Use explicit Insert types (no Omit<Database[...]> self-references)
 * so TypeScript resolves them eagerly without circular-type issues.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          avatar_url: string | null;
          locale: string;
          timezone: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          avatar_url?: string | null;
          locale?: string;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          locale?: string;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      workspaces: {
        Row: {
          id: string;
          name: string;
          slug: string;
          owner_id: string;
          vertical: 'saas' | 'agency' | 'ecommerce' | 'creator' | 'other' | null;
          base_currency: string;
          fiscal_year_start_month: number;
          plan: 'free' | 'starter' | 'pro' | 'business';
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          subscription_status: string;
          trial_ends_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          owner_id: string;
          vertical?: 'saas' | 'agency' | 'ecommerce' | 'creator' | 'other' | null;
          base_currency?: string;
          fiscal_year_start_month?: number;
          plan?: 'free' | 'starter' | 'pro' | 'business';
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          subscription_status?: string;
          trial_ends_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          slug?: string;
          vertical?: 'saas' | 'agency' | 'ecommerce' | 'creator' | 'other' | null;
          base_currency?: string;
          fiscal_year_start_month?: number;
          plan?: 'free' | 'starter' | 'pro' | 'business';
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          subscription_status?: string;
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      workspace_members: {
        Row: {
          workspace_id: string;
          user_id: string;
          role: 'owner' | 'admin' | 'viewer';
          invited_at: string;
          accepted_at: string | null;
        };
        Insert: {
          workspace_id: string;
          user_id: string;
          role: 'owner' | 'admin' | 'viewer';
          invited_at?: string;
          accepted_at?: string | null;
        };
        Update: {
          role?: 'owner' | 'admin' | 'viewer';
          accepted_at?: string | null;
        };
        Relationships: [];
      };
      integrations: {
        Row: {
          id: string;
          workspace_id: string;
          provider: 'stripe' | 'qbo' | 'xero' | 'plaid' | 'gusto' | 'deel';
          provider_account_id: string | null;
          access_token_encrypted: string;
          refresh_token_encrypted: string | null;
          token_expires_at: string | null;
          scope: string | null;
          status: 'active' | 'expired' | 'revoked' | 'error';
          last_synced_at: string | null;
          last_error: string | null;
          metadata: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          provider: 'stripe' | 'qbo' | 'xero' | 'plaid' | 'gusto' | 'deel';
          provider_account_id?: string | null;
          access_token_encrypted: string;
          refresh_token_encrypted?: string | null;
          token_expires_at?: string | null;
          scope?: string | null;
          status?: 'active' | 'expired' | 'revoked' | 'error';
          last_synced_at?: string | null;
          last_error?: string | null;
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          status?: 'active' | 'expired' | 'revoked' | 'error';
          last_synced_at?: string | null;
          last_error?: string | null;
          metadata?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      accounts: {
        Row: {
          id: string;
          workspace_id: string;
          integration_id: string | null;
          provider_account_id: string;
          name: string;
          type: 'checking' | 'savings' | 'credit_card' | 'stripe' | 'cash' | 'other';
          currency: string;
          current_balance: number | null;
          available_balance: number | null;
          mask: string | null;
          last_synced_at: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          integration_id?: string | null;
          provider_account_id: string;
          name: string;
          type: 'checking' | 'savings' | 'credit_card' | 'stripe' | 'cash' | 'other';
          currency?: string;
          current_balance?: number | null;
          available_balance?: number | null;
          mask?: string | null;
          last_synced_at?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          type?: 'checking' | 'savings' | 'credit_card' | 'stripe' | 'cash' | 'other';
          currency?: string;
          current_balance?: number | null;
          available_balance?: number | null;
          mask?: string | null;
          last_synced_at?: string | null;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          workspace_id: string | null;
          name: string;
          parent_id: string | null;
          type: 'income' | 'expense' | 'transfer' | 'cogs';
          is_system: boolean;
          color: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id?: string | null;
          name: string;
          parent_id?: string | null;
          type: 'income' | 'expense' | 'transfer' | 'cogs';
          is_system?: boolean;
          color?: string | null;
          created_at?: string;
        };
        Update: {
          name?: string;
          parent_id?: string | null;
          type?: 'income' | 'expense' | 'transfer' | 'cogs';
          color?: string | null;
        };
        Relationships: [];
      };
      transactions: {
        Row: {
          id: string;
          workspace_id: string;
          account_id: string;
          provider_transaction_id: string | null;
          date: string;
          posted_at: string | null;
          amount: number;
          currency: string;
          description: string | null;
          merchant: string | null;
          category_id: string | null;
          is_recurring: boolean;
          is_pending: boolean;
          is_transfer: boolean;
          notes: string | null;
          metadata: Json;
          raw_payload: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          account_id: string;
          provider_transaction_id?: string | null;
          date: string;
          posted_at?: string | null;
          amount: number;
          currency?: string;
          description?: string | null;
          merchant?: string | null;
          category_id?: string | null;
          is_recurring?: boolean;
          is_pending?: boolean;
          is_transfer?: boolean;
          notes?: string | null;
          metadata?: Json;
          raw_payload?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          date?: string;
          amount?: number;
          currency?: string;
          description?: string | null;
          merchant?: string | null;
          category_id?: string | null;
          is_recurring?: boolean;
          is_pending?: boolean;
          is_transfer?: boolean;
          notes?: string | null;
          metadata?: Json;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'transactions_account_id_fkey';
            columns: ['account_id'];
            referencedRelation: 'accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      csv_uploads: {
        Row: {
          id: string;
          workspace_id: string;
          account_id: string | null;
          uploaded_by: string;
          file_name: string;
          file_size: number | null;
          storage_path: string | null;
          status: 'pending' | 'processing' | 'done' | 'error';
          row_count: number | null;
          imported_count: number | null;
          skipped_count: number | null;
          error_detail: string | null;
          date_from: string | null;
          date_to: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          account_id?: string | null;
          uploaded_by: string;
          file_name: string;
          file_size?: number | null;
          storage_path?: string | null;
          status?: 'pending' | 'processing' | 'done' | 'error';
          row_count?: number | null;
          imported_count?: number | null;
          skipped_count?: number | null;
          error_detail?: string | null;
          date_from?: string | null;
          date_to?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          account_id?: string | null;
          status?: 'pending' | 'processing' | 'done' | 'error';
          row_count?: number | null;
          imported_count?: number | null;
          skipped_count?: number | null;
          error_detail?: string | null;
          date_from?: string | null;
          date_to?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_workspace_member: {
        Args: { workspace_id: string };
        Returns: boolean;
      };
      get_cash_balance: {
        Args: { p_workspace_id: string };
        Returns: number;
      };
      get_gross_burn: {
        Args: { p_workspace_id: string; p_days?: number };
        Returns: number;
      };
      get_net_burn: {
        Args: { p_workspace_id: string; p_days?: number };
        Returns: number;
      };
      get_mrr: {
        Args: { p_workspace_id: string };
        Returns: number;
      };
      get_runway_months: {
        Args: { p_workspace_id: string };
        Returns: number | null;
      };
      get_recent_transactions: {
        Args: { p_workspace_id: string; p_limit?: number };
        Returns: {
          id: string;
          date: string;
          description: string;
          amount: number;
          currency: string;
          account_name: string;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
