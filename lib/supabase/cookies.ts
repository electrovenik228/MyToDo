import type { CookieOptions } from "@supabase/ssr";

/** FR-A-02: a session lives 30 days and is renewed while the app is used. */
export const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

/**
 * @supabase/ssr always asks for 400 days and ignores `cookieOptions.maxAge`,
 * so every place that writes its cookies must cap the lifetime itself.
 * Deleting a cookie (maxAge 0) is left as is.
 */
export function capSessionAge(options: CookieOptions): CookieOptions {
  return {
    ...options,
    maxAge: Math.min(options.maxAge ?? SESSION_MAX_AGE, SESSION_MAX_AGE),
  };
}
