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

// --- Server only. Never import the functions below into client components. ---

/** Service role key: bypasses RLS, for the webhook route and cron only. */
export function getServiceRoleKey(): string {
  return z.string().min(1).parse(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

const githubEnvSchema = z.object({
  token: z.string().min(1).optional(),
  webhookSecret: z.string().min(1).optional(),
  apiUrl: z.url().default("https://api.github.com"),
  appUrl: z.string().optional(),
});

export type GithubEnv = z.infer<typeof githubEnvSchema>;

/** GitHub settings. Missing values are allowed: the caller decides what to show. */
export function getGithubEnv(): GithubEnv {
  return githubEnvSchema.parse({
    token: process.env.GITHUB_TOKEN || undefined,
    webhookSecret: process.env.GITHUB_WEBHOOK_SECRET || undefined,
    apiUrl: process.env.GITHUB_API_URL || undefined,
    appUrl: process.env.APP_URL || undefined,
  });
}
