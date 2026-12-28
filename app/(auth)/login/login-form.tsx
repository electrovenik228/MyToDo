"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sendLink, verifyCode, type LoginState } from "@/lib/auth/actions";

const INITIAL: LoginState = { step: "email", email: "" };

/** linkError is shown until the first submit. */
export function LoginForm({ linkError }: { linkError: React.ReactNode }) {
  const [sent, send, sending] = useActionState(sendLink, INITIAL);
  // Set to the sent state when the user goes back to fix the address.
  const [dismissed, setDismissed] = useState<LoginState | null>(null);

  if (sent.step === "code" && sent !== dismissed) {
    return <CodeForm email={sent.email} onBack={() => setDismissed(sent)} />;
  }
  return (
    <form action={send} className="space-y-4" noValidate>
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">
          Почта
        </label>
        <Input
          key={sent.email}
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={sent.email}
          aria-invalid={!!sent.error}
          aria-describedby="login-error"
        />
      </div>
      {sent === INITIAL && linkError}
      <FormError id="login-error">{sent.error}</FormError>
      <Button type="submit" className="h-11 w-full" disabled={sending}>
        {sending ? "Отправляем…" : "Получить ссылку"}
      </Button>
    </form>
  );
}

function CodeForm({ email, onBack }: { email: string; onBack: () => void }) {
  const [state, verify, verifying] = useActionState(verifyCode, {
    step: "code",
    email,
  } satisfies LoginState);

  return (
    <form action={verify} className="space-y-4" noValidate>
      <p className="text-sm text-muted-foreground">
        Письмо отправлено на{" "}
        <span className="font-medium break-all text-foreground">{email}</span>.
        Открой ссылку из него или введи код.
      </p>
      <input type="hidden" name="email" value={email} />
      <div className="space-y-2">
        <label htmlFor="code" className="text-sm font-medium">
          Код из письма
        </label>
        <Input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          autoFocus
          className="tracking-widest"
          aria-invalid={!!state.error}
          aria-describedby="code-error"
        />
      </div>
      <FormError id="code-error">{state.error}</FormError>
      <Button type="submit" className="h-11 w-full" disabled={verifying}>
        {verifying ? "Проверяем…" : "Войти"}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="h-11 w-full"
        onClick={onBack}
      >
        Другая почта или новое письмо
      </Button>
    </form>
  );
}

export function FormError({
  id,
  children,
}: {
  id?: string;
  children?: string;
}) {
  return (
    <p id={id} role="alert" className="text-sm text-destructive empty:hidden">
      {children}
    </p>
  );
}
