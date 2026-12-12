import type { Metadata } from "next";
import { Suspense } from "react";
import { LOGIN_ERRORS, loginErrorSchema } from "@/lib/auth/schemas";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Вход" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-4 py-8">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">
        Вход в MyToDo
      </h1>
      <Suspense fallback={<LoginForm />}>
        <LoginFormWithError searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginFormWithError({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  const error = loginErrorSchema.parse((await searchParams).error);
  return <LoginForm initialError={error && LOGIN_ERRORS[error]} />;
}
