import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  adminClient,
  anonClient,
  createUser,
  deleteUser,
  fillAllTables,
  must,
  type TableName,
  type TestUser,
} from "./helpers";

// `satisfies Record` makes TypeScript complain when a new table is not listed.
const TABLES = Object.keys({
  profiles: 1,
  projects: 1,
  project_commits: 1,
  project_status_log: 1,
  tasks: 1,
  task_series: 1,
  goals: 1,
  habits: 1,
  habit_versions: 1,
  habit_logs: 1,
  categories: 1,
  transactions: 1,
  recurring_payments: 1,
  budgets: 1,
  debts: 1,
  debt_payments: 1,
  push_subscriptions: 1,
  notification_log: 1,
  github_webhooks: 1,
} satisfies Record<TableName, 1>) as TableName[];

/** History the app only reads; triggers write it. */
const READ_ONLY: readonly TableName[] = ["habit_versions"];

const PERMISSION_DENIED = "42501";
const FOREIGN_KEY_VIOLATION = "23503";

let userA: TestUser;
let userB: TestUser;
let rowsB: Record<TableName, string>;

beforeAll(async () => {
  [userA, userB] = await Promise.all([createUser(), createUser()]);
  rowsB = await fillAllTables(userB);
});

afterAll(async () => {
  // Also proves that a user with data in every table can be deleted.
  await Promise.all([deleteUser(userA), deleteUser(userB)]);
});

test("there are 19 tables", () => {
  expect(TABLES).toHaveLength(19);
});

describe.each(TABLES)("%s", (table) => {
  test("row exists and its owner sees it", async () => {
    const rows = await must(
      userB.client.from(table).select("id").eq("id", rowsB[table]),
    );
    expect(rows).toHaveLength(1);
  });

  test("anonymous client has no access", async () => {
    const anon = anonClient();
    const read = await anon.from(table).select("id");
    expect(read.data).toBeNull();
    expect(read.error?.code).toBe(PERMISSION_DENIED);

    const remove = await anon.from(table).delete().eq("id", rowsB[table]);
    expect(remove.error?.code).toBe(PERMISSION_DENIED);
  });

  test("another user cannot read, change or delete the row", async () => {
    const { client } = userA;
    const id = rowsB[table];
    expect(await must(client.from(table).select("id").eq("id", id))).toEqual(
      [],
    );
    const update = await client
      .from(table)
      .update({ updated_at: "2000-01-01T00:00:00Z" })
      .eq("id", id)
      .select("id");
    const remove = await client.from(table).delete().eq("id", id).select("id");
    for (const { data, error } of [update, remove]) {
      if (READ_ONLY.includes(table)) {
        expect(error?.code).toBe(PERMISSION_DENIED);
      } else {
        expect(error).toBeNull();
        expect(data).toEqual([]);
      }
    }

    const still = await must(
      adminClient().from(table).select("id").eq("id", id),
    );
    expect(still).toHaveLength(1);
  });
});

test("the debts view follows RLS", async () => {
  const own = await must(userB.client.from("debts_with_balance").select("id"));
  expect(own).toHaveLength(1);
  const other = await must(
    userA.client.from("debts_with_balance").select("id"),
  );
  expect(other).toEqual([]);
  const anon = await anonClient().from("debts_with_balance").select("id");
  expect(anon.error?.code).toBe(PERMISSION_DENIED);
});

test("the habit history view follows RLS", async () => {
  const own = await must(userB.client.from("habit_history").select("habit_id"));
  expect(own).toEqual([{ habit_id: rowsB.habits }]);
  const other = await must(userA.client.from("habit_history").select("*"));
  expect(other).toEqual([]);
  const anon = await anonClient().from("habit_history").select("habit_id");
  expect(anon.error?.code).toBe(PERMISSION_DENIED);
});

test("the GitHub view follows RLS", async () => {
  await must(
    userB.client
      .from("projects")
      .update({ github_repo: "me/site" })
      .eq("id", rowsB.projects)
      .select("id"),
  );
  const own = await must(
    userB.client.from("project_github").select("project_id"),
  );
  expect(own).toHaveLength(1);
  const other = await must(userA.client.from("project_github").select("*"));
  expect(other).toEqual([]);
  const anon = await anonClient().from("project_github").select("project_id");
  expect(anon.error?.code).toBe(PERMISSION_DENIED);
});

test("a row cannot be created for another user", async () => {
  const { error } = await userA.client
    .from("projects")
    .insert({ title: "Чужой", user_id: userB.id });
  expect(error?.code).toBe(PERMISSION_DENIED);
});

test("a row cannot be handed over to another user", async () => {
  const { id } = await must(
    userA.client
      .from("projects")
      .insert({ title: "Мой" })
      .select("id")
      .single(),
  );
  const { error } = await userA.client
    .from("projects")
    .update({ user_id: userB.id })
    .eq("id", id);
  expect(error?.code).toBe(PERMISSION_DENIED);
});

test("a row cannot link to another user's row", async () => {
  const task = await userA.client
    .from("tasks")
    .insert({ title: "Чужой проект", project_id: rowsB.projects });
  expect(task.error?.code).toBe(FOREIGN_KEY_VIOLATION);

  const payment = await userA.client
    .from("debt_payments")
    // More than B owes: the error must not reveal that.
    .insert({ debt_id: rowsB.debts, amount: 5000, paid_on: "2026-12-02" });
  expect(payment.error?.code).toBe(FOREIGN_KEY_VIOLATION);
});
