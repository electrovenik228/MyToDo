import { afterAll, beforeAll, expect, test } from "vitest";
import {
  anonClient,
  createUser,
  deleteUser,
  must,
  type TestUser,
} from "./helpers";

const PERMISSION_DENIED = "42501";

let owner: TestUser;
let stranger: TestUser;

beforeAll(async () => {
  [owner, stranger] = await Promise.all([createUser(), createUser()]);
});

afterAll(async () => {
  await Promise.all([deleteUser(owner), deleteUser(stranger)]);
});

async function createProject(title: string) {
  const { id } = await must(
    owner.client.from("projects").insert({ title }).select("id").single(),
  );
  return id;
}

const getStats = (project_id: string) =>
  must(
    owner.client
      .from("project_stats")
      .select("tasks_total, tasks_done, income, expense")
      .eq("project_id", project_id)
      .single(),
  );

async function categoryId(kind: "income" | "expense") {
  const { id } = await must(
    owner.client
      .from("categories")
      .select("id")
      .eq("kind", kind)
      .limit(1)
      .single(),
  );
  return id;
}

test("an empty project has zeros", async () => {
  expect(await getStats(await createProject("Пустой"))).toEqual({
    tasks_total: 0,
    tasks_done: 0,
    income: 0,
    expense: 0,
  });
});

test("counts only the project's own tasks and money", async () => {
  const { client } = owner;
  const id = await createProject("Сайт");
  const other = await createProject("Другой");
  await must(
    client
      .from("tasks")
      .insert([
        { title: "1", project_id: id, status: "todo" },
        { title: "2", project_id: id, status: "in_progress" },
        {
          title: "3",
          project_id: id,
          status: "done",
          completed_at: "2026-12-01T00:00:00Z",
        },
        { title: "4", project_id: other, status: "todo" },
        { title: "5", status: "todo" },
      ])
      .select("id"),
  );
  const [income, expense] = [
    await categoryId("income"),
    await categoryId("expense"),
  ];
  const day = { occurred_on: "2026-12-01" };
  await must(
    client
      .from("transactions")
      .insert([
        {
          ...day,
          kind: "income",
          amount: 35_000,
          category_id: income,
          project_id: id,
        },
        {
          ...day,
          kind: "income",
          amount: 5_000,
          category_id: income,
          project_id: id,
        },
        {
          ...day,
          kind: "expense",
          amount: 12_500,
          category_id: expense,
          project_id: id,
        },
        {
          ...day,
          kind: "expense",
          amount: 1,
          category_id: expense,
          project_id: other,
        },
        { ...day, kind: "income", amount: 1, category_id: income },
      ])
      .select("id"),
  );
  // Three tasks and three transactions: a plain join would multiply the sums.
  expect(await getStats(id)).toEqual({
    tasks_total: 3,
    tasks_done: 1,
    income: 40_000,
    expense: 12_500,
  });
});

test("recurring occurrences do not count toward progress", async () => {
  const { client } = owner;
  const id = await createProject("Спорт");
  const { id: series_id } = await must(
    client
      .from("task_series")
      .insert({
        title: "Зарядка",
        project_id: id,
        recurrence: { freq: "daily" },
      })
      .select("id")
      .single(),
  );
  const { id: first } = await must(
    client
      .from("tasks")
      .insert({
        title: "Зарядка",
        project_id: id,
        series_id,
        due_date: "2026-12-01",
      })
      .select("id")
      .single(),
  );
  await must(
    client
      .from("tasks")
      .insert({ title: "Разовая", project_id: id })
      .select("id"),
  );
  // Done, and the next occurrence appears: neither changes the numbers.
  await must(
    client.rpc("complete_task", { p_id: first, p_next_due: "2026-12-02" }),
  );
  expect(await getStats(id)).toMatchObject({ tasks_total: 1, tasks_done: 0 });
});

test("the view follows RLS", async () => {
  await createProject("Чужим не виден");
  expect(
    await must(stranger.client.from("project_stats").select("project_id")),
  ).toEqual([]);
  const anon = await anonClient().from("project_stats").select("project_id");
  expect(anon.error?.code).toBe(PERMISSION_DENIED);
});
