import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { inject } from "vitest";
import type { Database } from "@/lib/database.types";
import { today } from "@/lib/dates";

export type Client = SupabaseClient<Database>;
export type TableName = keyof Database["public"]["Tables"];

function connect(key: string): Client {
  return createClient<Database>(inject("supabase").API_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const anonClient = () => connect(inject("supabase").ANON_KEY);
export const adminClient = () => connect(inject("supabase").SERVICE_ROLE_KEY);

export type TestUser = { id: string; client: Client };

/** A confirmed user with a signed-in client. Password login exists only in tests. */
export async function createUser(): Promise<TestUser> {
  const email = `${randomUUID()}@mytodo.test`;
  const password = randomUUID();
  const created = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (created.error) throw created.error;
  const client = anonClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { id: created.data.user.id, client };
}

export async function deleteUser(user: TestUser) {
  const { error } = await adminClient().auth.admin.deleteUser(user.id);
  if (error) throw error;
}

type Result<T> = { data: T; error: { message: string } | null };

/** Returns the row or fails the test with the database message. */
export async function must<T>(
  query: PromiseLike<Result<T>>,
): Promise<NonNullable<T>> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  if (data === null || data === undefined) throw new Error("no data returned");
  return data;
}

/** Puts at least one row into each of the 19 tables; returns one id per table. */
export async function fillAllTables({
  id: user_id,
  client,
}: TestUser): Promise<Record<TableName, string>> {
  const { id: profiles } = await must(
    client.from("profiles").select("id").single(),
  );
  const { id: categories } = await must(
    client
      .from("categories")
      .select("id")
      .eq("kind", "expense")
      .eq("name", "Еда")
      .single(),
  );
  const { id: projects } = await must(
    client.from("projects").insert({ title: "Сайт" }).select("id").single(),
  );
  const { id: project_status_log } = await must(
    client
      .from("project_status_log")
      .select("id")
      .eq("project_id", projects)
      .single(),
  );
  const { id: project_commits } = await must(
    client
      .from("project_commits")
      .insert({
        project_id: projects,
        sha: "abc",
        message: "init",
        author: "me",
        committed_at: "2026-12-01T00:00:00Z",
        url: "https://example.com",
        repo: "me/site",
      })
      .select("id")
      .single(),
  );
  const { id: task_series } = await must(
    client
      .from("task_series")
      .insert({
        title: "Зарядка",
        project_id: projects,
        recurrence: { freq: "daily" },
      })
      .select("id")
      .single(),
  );
  const { id: tasks } = await must(
    client
      .from("tasks")
      .insert({
        title: "Задача",
        project_id: projects,
        series_id: task_series,
        due_date: "2026-12-01",
      })
      .select("id")
      .single(),
  );
  const { id: goals } = await must(
    client
      .from("goals")
      .insert({
        title: "Цель",
        period: "month",
        period_start: "2026-12-01",
        target_value: 5,
      })
      .select("id")
      .single(),
  );
  const { id: habits } = await must(
    client.from("habits").insert({ title: "Спорт" }).select("id").single(),
  );
  // Written by a trigger together with the habit.
  const { id: habit_versions } = await must(
    client.from("habit_versions").select("id").eq("habit_id", habits).single(),
  );
  const { id: habit_logs } = await must(
    client
      .from("habit_logs")
      .insert({ habit_id: habits, log_date: today(), value: 1 })
      .select("id")
      .single(),
  );
  const { id: debts } = await must(
    client
      .from("debts")
      .insert({
        direction: "i_owe",
        counterparty: "Асан",
        amount: 1000,
        opened_on: "2026-12-01",
      })
      .select("id")
      .single(),
  );
  const { id: debt_payments } = await must(
    client
      .from("debt_payments")
      .insert({ debt_id: debts, amount: 100, paid_on: "2026-12-02" })
      .select("id")
      .single(),
  );
  const { id: transactions } = await must(
    client
      .from("transactions")
      .insert({
        kind: "expense",
        amount: 100,
        category_id: categories,
        project_id: projects,
        occurred_on: "2026-12-02",
        debt_payment_id: debt_payments,
      })
      .select("id")
      .single(),
  );
  const { id: recurring_payments } = await must(
    client
      .from("recurring_payments")
      .insert({
        title: "Хостинг",
        amount: 500,
        category_id: categories,
        day_of_month: 31,
      })
      .select("id")
      .single(),
  );
  const { id: budgets } = await must(
    client
      .from("budgets")
      .insert({
        category_id: categories,
        month: "2026-12-01",
        limit_amount: 10000,
      })
      .select("id")
      .single(),
  );
  const { id: push_subscriptions } = await must(
    client
      .from("push_subscriptions")
      .insert({ endpoint: "https://push.example", p256dh: "k", auth: "a" })
      .select("id")
      .single(),
  );
  const { id: github_webhooks } = await must(
    client
      .from("github_webhooks")
      .insert({ repo: "me/site", hook_id: 1 })
      .select("id")
      .single(),
  );
  // As in production: cron writes with the service role and names the user.
  const { id: notification_log } = await must(
    adminClient()
      .from("notification_log")
      .insert({
        user_id,
        kind: "morning",
        channel: "push",
        scheduled_for: "2026-12-01T03:30:00Z",
      })
      .select("id")
      .single(),
  );

  return {
    profiles,
    projects,
    project_commits,
    project_status_log,
    tasks,
    task_series,
    goals,
    habits,
    habit_versions,
    habit_logs,
    categories,
    transactions,
    recurring_payments,
    budgets,
    debts,
    debt_payments,
    push_subscriptions,
    notification_log,
    github_webhooks,
  };
}
