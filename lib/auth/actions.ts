"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAllowedEmail } from "./allowed-email";
import { codeSchema, emailSchema, LOGIN_ERRORS } from "./schemas";

export type LoginState = {
  step: "email" | "code";
  email: string;
  error?: string;
};

async function getOrigin() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  // Next.js has already checked that Origin matches the host.
  return (await headers()).get("origin");
}

export async function sendLink(
  _state: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const raw = formData.get("email");
  const typed = typeof raw === "string" ? raw : "";
  const parsed = emailSchema.safeParse(typed);
  if (!parsed.success) {
    return {
      step: "email",
      email: typed,
      error: parsed.error.issues[0]?.message,
    };
  }
  const email = parsed.data;
  if (!isAllowedEmail(email)) {
    return { step: "email", email, error: LOGIN_ERRORS.not_allowed };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${await getOrigin()}/auth/callback` },
  });
  if (error) {
    console.error("signInWithOtp failed:", error.code, error.status);
    return {
      step: "email",
      email,
      error:
        error.status === 429
          ? "Слишком много писем. Попробуй позже."
          : "Письмо не отправилось. Попробуй ещё раз.",
    };
  }
  return { step: "code", email };
}

export async function verifyCode(
  state: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success || !isAllowedEmail(email.data)) {
    return { step: "email", email: "", error: LOGIN_ERRORS.not_allowed };
  }
  const code = codeSchema.safeParse(formData.get("code"));
  if (!code.success) {
    return { ...state, error: code.error.issues[0]?.message };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    email: email.data,
    token: code.data,
    type: "email",
  });
  if (error) {
    return { ...state, error: "Код не подошёл: он неверный или устарел." };
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  // Only this device: the phone stays signed in after leaving on a PC.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
