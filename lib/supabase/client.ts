import {
  createBrowserClient,
  parseCookieHeader,
  serializeCookieHeader,
} from "@supabase/ssr";
import type { Database } from "@/lib/database.types";
import { getSupabaseEnv } from "@/lib/env";
import { capSessionAge } from "./cookies";

/** Client for browser code. Access is limited by RLS. */
export function createClient() {
  const { url, anonKey } = getSupabaseEnv();
  return createBrowserClient<Database>(url, anonKey, {
    cookies: {
      getAll: () =>
        parseCookieHeader(document.cookie).map(({ name, value }) => ({
          name,
          value: value ?? "",
        })),
      setAll: (cookiesToSet) => {
        for (const { name, value, options } of cookiesToSet) {
          document.cookie = serializeCookieHeader(
            name,
            value,
            capSessionAge(options),
          );
        }
      },
    },
  });
}
