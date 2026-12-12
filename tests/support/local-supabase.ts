import { execFileSync } from "node:child_process";
import { z } from "zod";

const statusSchema = z.object({
  API_URL: z.url({ hostname: /^(localhost|127\.0\.0\.1)$/ }),
  MAILPIT_URL: z.url({ hostname: /^(localhost|127\.0\.0\.1)$/ }),
  ANON_KEY: z.string().min(1),
  SERVICE_ROLE_KEY: z.string().min(1),
});

export type LocalSupabase = z.infer<typeof statusSchema>;

/**
 * Address and keys of the running local stack. Tests take them from the CLI and
 * never from .env files, so they cannot reach the production project.
 */
export function getLocalSupabase(): LocalSupabase {
  let output: string;
  try {
    output = execFileSync(
      "pnpm",
      ["exec", "supabase", "status", "--output", "json"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
  } catch {
    throw new Error("Local Supabase is not running: pnpm exec supabase start");
  }
  return statusSchema.parse(JSON.parse(output));
}
