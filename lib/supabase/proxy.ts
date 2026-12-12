import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAllowedEmail } from "@/lib/auth/allowed-email";
import type { Database } from "@/lib/database.types";
import { getSupabaseEnv } from "@/lib/env";
import { capSessionAge } from "./cookies";

const PUBLIC_PATHS = ["/login", "/auth/callback"];

/** Refreshes the session and sends everyone but the owner to /login. */
export async function updateSession(request: NextRequest) {
  const { url, anonKey } = getSupabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, capSessionAge(options));
        }
        // Forbids caching of a response that carries session cookies.
        for (const [key, value] of Object.entries(headers)) {
          response.headers.set(key, value);
        }
      },
    },
  });

  function redirectTo(path: string) {
    const redirect = NextResponse.redirect(new URL(path, request.url));
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    redirect.headers.set("cache-control", "private, no-store");
    return redirect;
  }

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const { pathname } = request.nextUrl;

  if (claims && !isAllowedEmail(claims.email)) {
    await supabase.auth.signOut({ scope: "local" });
    return redirectTo("/login?error=not_allowed");
  }
  if (!claims && !PUBLIC_PATHS.includes(pathname)) {
    return redirectTo("/login");
  }
  if (claims && pathname === "/login") {
    return redirectTo("/");
  }
  return response;
}
