import { z } from "zod";

const publicEnvSchema = z.object({
  url: z.url(),
  anonKey: z.string().min(1),
});

/** Supabase address and public key. Safe to use in the browser. */
export function getSupabaseEnv() {
  // Next.js inlines NEXT_PUBLIC_* only when the full name is written out.
  return publicEnvSchema.parse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}
