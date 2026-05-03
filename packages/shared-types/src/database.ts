/**
 * Supabase Database type definition.
 *
 * For Phase 0 we hand-author the structural shape; from Phase 1 onward this
 * file should be regenerated from the live schema with:
 *
 *   npx supabase gen types typescript --linked > packages/shared-types/src/database.ts
 *
 * Until then, treat this file as the contract that Supabase clients use.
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
        };
        Update: Partial<Database['public']['Tables']['profiles']['Insert']>;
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
        Insert: Omit<
          Database['public']['Tables']['workspaces']['Row'],
          'id' | 'created_at' | 'updated_at'
        > & { id?: string };
        Update: Partial<Database['public']['Tables']['workspaces']['Insert']>;
      };
      // The remaining tables follow the same Row/Insert/Update shape and will
      // be filled in via the codegen path described above. Phase 0 only needs
      // profiles + workspaces typed for auth + onboarding flows.
    };
    Views: Record<string, never>;
    Functions: {
      is_workspace_member: {
        Args: { workspace_uuid: string };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
