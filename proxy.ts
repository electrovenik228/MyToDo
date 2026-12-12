import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Everything except build assets, icons and the PWA manifest.
  matcher: [
    "/((?!_next/static/|_next/image|icons/|manifest\\.webmanifest$|favicon\\.ico$).*)",
  ],
};
