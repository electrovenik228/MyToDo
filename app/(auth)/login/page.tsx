import type { Metadata } from "next";
import { Suspense } from "react";
import { LOGIN_ERRORS, loginErrorSchema } from "@/lib/auth/schemas";
import { FormError, LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Вход" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-4 py-8">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">
        Вход в MyToDo
      </h1>
      {/* The form stays out of Suspense: a streamed copy would replace it together
          with an email typed before the page has fully loaded. */}
      <LoginForm
        linkError={
          <Suspense>
            <LinkError searchParams={searchParams} />
          </Suspense>
        }
      />
    </main>
  );
}

/** Why the link from the email did not work. */
async function LinkError({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  const error = loginErrorSchema.parse((await searchParams).error);
  return error ? <FormError>{LOGIN_ERRORS[error]}</FormError> : null;
}
