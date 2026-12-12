import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { isAllowedEmail } from "@/lib/auth/allowed-email";
import { callbackSchema } from "@/lib/auth/schemas";
import { createClient } from "@/lib/supabase/server";

/** Landing page of the link from the sign-in email. */
export async function GET(request: NextRequest) {
  const params = callbackSchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!params.success) redirect("/login?error=bad_link");

  const supabase = await createClient();
  const { data, error } =
    "code" in params.data
      ? await supabase.auth.exchangeCodeForSession(params.data.code)
      : await supabase.auth.verifyOtp(params.data);
  if (error || !data.user) redirect("/login?error=bad_link");

  if (!isAllowedEmail(data.user.email)) {
    await supabase.auth.signOut({ scope: "local" });
    redirect("/login?error=not_allowed");
  }
  redirect("/");
}
