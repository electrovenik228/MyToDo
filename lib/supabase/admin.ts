import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { getServiceRoleKey, getSupabaseEnv } from "@/lib/env";

/**
 * Service role client: bypasses RLS. Only for webhook and cron routes, which check
 * their own secret. Never import into client components.
 */
export function createAdminClient() {
  return createClient<Database>(getSupabaseEnv().url, getServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
