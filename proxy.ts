import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Everything except build assets, icons, the PWA manifest and the GitHub
  // webhook, which has no session and checks its signature instead.
  matcher: [
    "/((?!_next/static/|_next/image|icons/|manifest\\.webmanifest$|favicon\\.ico$|api/github/webhook$).*)",
  ],
};
