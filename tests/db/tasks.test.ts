import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { Json } from "@/lib/database.types";
import { createUser, deleteUser, must, type TestUser } from "./helpers";

const FOREIGN_KEY_VIOLATION = "23503";
const CHECK_VIOLATION = "23514";
const NOT_FOUND = "P0002";
const INVALID = "22023";

let owner: TestUser;
let stranger: TestUser;

beforeAll(async () => {
  [owner, stranger] = await Promise.all([createUser(), createUser()]);
});

afterAll(async () => {
  await Promise.all([deleteUser(owner), deleteUser(stranger)]);
});

async function createSeries(
  fields: {
    recurrence?: NonNullable<Json>;
    remind_time?: string;
    active?: boolean;
  } = {},
) {
  const { client } = owner;
  const series = await must(
    client
      .from("task_series")
      .insert({
        title: "Зарядка",
        priority: 2,
        due_time: "07:00",
        checklist: [{ id: "a", text: "Отжимания", done: false }],
        recurrence: { freq: "daily" },
        ...fields,
      })
      .select("id")
      .single(),
  );
  const task = await must(
    client
      .from("tasks")
      .insert({
        title: "Зарядка",
        priority: 2,
        due_date: "2026-12-14",
        due_time: "07:00",
        series_id: series.id,
      })
      .select("id")
      .single(),
  );
  return { seriesId: series.id, taskId: task.id };
}

const occurrences = (seriesId: string) =>
  must(
    owner.client
      .from("tasks")
      .select("id, due_date, status, spawned_from, remind_at, checklist")
      .eq("series_id", seriesId)
      .order("due_date"),
  );

/** For calls that return nothing. */
async function run(query: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await query;
  if (error) throw new Error(error.message);
}

const complete = (id: string, next = "2026-12-15") =>
  owner.client.rpc("complete_task", { p_id: id, p_next_due: next });

describe("complete_task", () => {
  test("creates the next occurrence from the series", async () => {
    const { seriesId, taskId } = await createSeries({ remind_time: "06:45" });
    const [next] = await must(complete(taskId));
    expect(next).toMatchObject({
      title: "Зарядка",
      priority: 2,
      due_date: "2026-12-15",
      due_time: "07:00:00",
      status: "todo",
      series_id: seriesId,
      spawned_from: taskId,
      // 06:45 in Bishkek is 00:45 UTC.
      remind_at: "2026-12-15T00:45:00+00:00",
      checklist: [{ id: "a", text: "Отжимания", done: false }],
    });
    const rows = await occurrences(seriesId);
    expect(rows.map((row) => [row.due_date, row.status])).toEqual([
      ["2026-12-14", "done"],
      ["2026-12-15", "todo"],
    ]);
  });

  test("a double tap creates one occurrence", async () => {
    const { seriesId, taskId } = await createSeries();
    const results = await Promise.all([complete(taskId), complete(taskId)]);
    for (const { error } of results) expect(error).toBeNull();
    expect(await occurrences(seriesId)).toHaveLength(2);
    // Both calls return the same next occurrence.
    expect(results[0].data?.[0]?.id).toBe(results[1].data?.[0]?.id);
  });

  test("undo and done again create one occurrence", async () => {
    const { seriesId, taskId } = await createSeries();
    await must(complete(taskId));
    await run(owner.client.rpc("reopen_task", { p_id: taskId }));
    let rows = await occurrences(seriesId);
    expect(rows.map((row) => row.status)).toEqual(["todo"]);
    await must(complete(taskId));
    await must(complete(taskId));
    rows = await occurrences(seriesId);
    expect(rows.map((row) => [row.due_date, row.status])).toEqual([
      ["2026-12-14", "done"],
      ["2026-12-15", "todo"],
    ]);
  });

  test("undo keeps a next occurrence that is already done", async () => {
    const { seriesId, taskId } = await createSeries();
    const [next] = await must(complete(taskId));
    await must(complete(next!.id, "2026-12-16"));
    await run(
      owner.client.rpc("reopen_task", {
        p_id: taskId,
        p_status: "in_progress",
      }),
    );
    const rows = await occurrences(seriesId);
    expect(rows.map((row) => [row.due_date, row.status])).toEqual([
      ["2026-12-14", "in_progress"],
      ["2026-12-15", "done"],
      ["2026-12-16", "todo"],
    ]);
  });

  test("a one-off task is only marked done", async () => {
    const { id } = await must(
      owner.client
        .from("tasks")
        .insert({ title: "Разовая" })
        .select("id")
        .single(),
    );
    expect(await must(complete(id))).toEqual([]);
    const task = await must(
      owner.client
        .from("tasks")
        .select("status, completed_at")
        .eq("id", id)
        .single(),
    );
    expect(task.status).toBe("done");
    expect(task.completed_at).not.toBeNull();
  });

  test("an ended series creates nothing", async () => {
    const { seriesId, taskId } = await createSeries({ active: false });
    expect(await must(complete(taskId))).toEqual([]);
    expect(await occurrences(seriesId)).toHaveLength(1);
  });

  test("the next date must come after the current one", async () => {
    const { taskId } = await createSeries();
    const { error } = await complete(taskId, "2026-12-14");
    expect(error?.code).toBe(INVALID);
  });

  test("another user's task is not found", async () => {
    const { taskId } = await createSeries();
    const { error } = await stranger.client.rpc("complete_task", {
      p_id: taskId,
      p_next_due: "2026-12-15",
    });
    expect(error?.code).toBe(NOT_FOUND);
    const reopen = await stranger.client.rpc("reopen_task", { p_id: taskId });
    expect(reopen.error?.code).toBe(NOT_FOUND);
  });
});

describe("skip_task", () => {
  test("deletes this occurrence and goes on with the next", async () => {
    const { seriesId, taskId } = await createSeries();
    const [next] = await must(
      owner.client.rpc("skip_task", {
        p_id: taskId,
        p_next_due: "2026-12-15",
      }),
    );
    const rows = await occurrences(seriesId);
    expect(rows.map((row) => [row.id, row.due_date, row.status])).toEqual([
      [next!.id, "2026-12-15", "todo"],
    ]);
    // The occurrence it came from is gone.
    expect(rows[0]!.spawned_from).toBeNull();
  });
});

describe("set_task_dates", () => {
  test("moves tasks and keeps the reminder's time of day", async () => {
    const { client } = owner;
    const [a, b] = await must(
      client
        .from("tasks")
        .insert([
          {
            title: "С напоминанием",
            due_date: "2026-12-10",
            due_time: "14:00",
            // 13:30 in Bishkek.
            remind_at: "2026-12-10T07:30:00Z",
          },
          { title: "Без даты" },
        ])
        .select("id"),
    );
    const moved = await must(
      client.rpc("set_task_dates", {
        p_changes: [
          { id: a!.id, due_date: "2026-12-14" },
          { id: b!.id, due_date: "2026-12-14" },
        ],
      }),
    );
    expect(moved).toHaveLength(2);
    const rows = await must(
      client
        .from("tasks")
        .select("id, due_date, due_time, remind_at")
        .in("id", [a!.id, b!.id]),
    );
    expect(rows.find((row) => row.id === a!.id)).toMatchObject({
      due_date: "2026-12-14",
      due_time: "14:00:00",
      remind_at: "2026-12-14T07:30:00+00:00",
    });
    expect(rows.find((row) => row.id === b!.id)?.due_date).toBe("2026-12-14");

    // To the inbox: no date, so no time and no reminder.
    await must(
      client.rpc("set_task_dates", {
        p_changes: [{ id: a!.id, due_date: null }],
      }),
    );
    expect(
      await must(
        client
          .from("tasks")
          .select("due_date, due_time, remind_at")
          .eq("id", a!.id)
          .single(),
      ),
    ).toEqual({ due_date: null, due_time: null, remind_at: null });
  });

  test("a recurring occurrence cannot lose its date", async () => {
    const { taskId } = await createSeries();
    const { error } = await owner.client.rpc("set_task_dates", {
      p_changes: [{ id: taskId, due_date: null }],
    });
    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  test("does not touch another user's tasks", async () => {
    const { taskId } = await createSeries();
    const moved = await must(
      stranger.client.rpc("set_task_dates", {
        p_changes: [{ id: taskId, due_date: "2027-01-01" }],
      }),
    );
    expect(moved).toEqual([]);
  });
});

describe("constraints", () => {
  test("a reminder needs a date", async () => {
    const { error } = await owner.client
      .from("tasks")
      .insert({ title: "Без даты", remind_at: "2026-12-14T03:00:00Z" });
    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  test("a series must have a valid rule", async () => {
    for (const recurrence of [
      { freq: "yearly" },
      { freq: "weekly", days: [] },
      { freq: "monthly" },
      { freq: "monthly", day_of_month: 32 },
    ]) {
      const { error } = await owner.client
        .from("task_series")
        .insert({ title: "Плохая", recurrence });
      expect(error?.code, JSON.stringify(recurrence)).toBe(CHECK_VIOLATION);
    }
  });

  test("a task cannot join another user's series", async () => {
    const series = await must(
      owner.client
        .from("task_series")
        .insert({ title: "Моя", recurrence: { freq: "daily" } })
        .select("id")
        .single(),
    );
    const { error } = await stranger.client.from("tasks").insert({
      title: "Чужая серия",
      due_date: "2026-12-14",
      series_id: series.id,
    });
    expect(error?.code).toBe(FOREIGN_KEY_VIOLATION);
  });
});
