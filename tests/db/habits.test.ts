import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { TablesInsert } from "@/lib/database.types";
import { addDays, today } from "@/lib/dates";
import {
  adminClient,
  createUser,
  deleteUser,
  must,
  type TestUser,
} from "./helpers";

const CHECK_VIOLATION = "23514";
const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";
const PERMISSION_DENIED = "42501";

const now = today();
const daysAgo = (days: number) => addDays(now, -days);

let owner: TestUser;
let stranger: TestUser;

beforeAll(async () => {
  [owner, stranger] = await Promise.all([createUser(), createUser()]);
});

afterAll(async () => {
  await Promise.all([deleteUser(owner), deleteUser(stranger)]);
});

async function createHabit(
  fields: Partial<TablesInsert<"habits">> = {},
  user = owner,
) {
  const { id } = await must(
    user.client
      .from("habits")
      .insert({ title: "Отжимания", kind: "count", target_min: 10, ...fields })
      .select("id")
      .single(),
  );
  return id;
}

const log = (habit_id: string, log_date: string, value = 10) =>
  owner.client.from("habit_logs").insert({ habit_id, log_date, value });

/** As the service role: the only way to get a log older than 7 days. */
const logOld = (user: TestUser, habit_id: string, log_date: string) =>
  must(
    adminClient()
      .from("habit_logs")
      .insert({ user_id: user.id, habit_id, log_date, value: 10 })
      .select("id")
      .single(),
  );

const versions = (habitId: string) =>
  must(
    owner.client
      .from("habit_versions")
      .select("effective_from, target_min, target_max, schedule_days")
      .eq("habit_id", habitId)
      .order("effective_from"),
  );

const longAgo = `${daysAgo(30)}T06:00:00Z`;
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

describe("7-day window", () => {
  test("today and 7 days back are allowed, 8 back and tomorrow are not", async () => {
    const habit = await createHabit();
    expect((await log(habit, now)).error).toBeNull();
    expect((await log(habit, daysAgo(7))).error).toBeNull();
    expect((await log(habit, daysAgo(8))).error?.code).toBe(CHECK_VIOLATION);
    expect((await log(habit, addDays(now, 1))).error?.code).toBe(
      CHECK_VIOLATION,
    );
  });

  test("a log cannot be moved out of the window", async () => {
    const habit = await createHabit();
    const { id } = await must(log(habit, now).select("id").single());
    for (const log_date of [daysAgo(8), addDays(now, 1)]) {
      const { error } = await owner.client
        .from("habit_logs")
        .update({ log_date })
        .eq("id", id);
      expect(error?.code).toBe(CHECK_VIOLATION);
    }
  });

  test("the service role skips the 7 days but not the future", async () => {
    const habit = await createHabit();
    await logOld(owner, habit, daysAgo(400));
    const { error } = await adminClient()
      .from("habit_logs")
      .insert({
        user_id: owner.id,
        habit_id: habit,
        log_date: addDays(now, 1),
        value: 1,
      });
    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  test("the user cannot change or delete an old log directly", async () => {
    const habit = await createHabit();
    const { id } = await logOld(owner, habit, daysAgo(8));
    const update = await owner.client
      .from("habit_logs")
      .update({ value: 99 })
      .eq("id", id);
    expect(update.error?.code).toBe(CHECK_VIOLATION);
    const remove = await owner.client.from("habit_logs").delete().eq("id", id);
    expect(remove.error?.code).toBe(CHECK_VIOLATION);

    const { value } = await must(
      owner.client.from("habit_logs").select("value").eq("id", id).single(),
    );
    expect(value).toBe(10);
  });

  test("the user deletes a habit that has old logs", async () => {
    const habit = await createHabit();
    await logOld(owner, habit, daysAgo(100));
    const { error } = await owner.client
      .from("habits")
      .delete()
      .eq("id", habit);
    expect(error).toBeNull();
    for (const table of ["habit_logs", "habit_versions"] as const) {
      const left = await must(
        adminClient().from(table).select("id").eq("habit_id", habit),
      );
      expect(left).toEqual([]);
    }
  });

  test("a user with old logs can be deleted", async () => {
    const user = await createUser();
    const habit = await createHabit({}, user);
    await logOld(user, habit, daysAgo(100));
    await deleteUser(user);
    const left = await must(
      adminClient().from("habit_logs").select("id").eq("habit_id", habit),
    );
    expect(left).toEqual([]);
  });
});

describe("one log per habit per day", () => {
  test("a second insert is refused, an upsert replaces the value", async () => {
    const habit = await createHabit();
    expect((await log(habit, now, 4)).error).toBeNull();
    expect((await log(habit, now, 5)).error?.code).toBe(UNIQUE_VIOLATION);

    await Promise.all(
      [6, 7, 8].map((value) =>
        owner.client
          .from("habit_logs")
          .upsert(
            { habit_id: habit, log_date: now, value },
            { onConflict: "habit_id,log_date" },
          )
          .throwOnError(),
      ),
    );
    const rows = await must(
      owner.client.from("habit_logs").select("value").eq("habit_id", habit),
    );
    expect(rows).toHaveLength(1);
    expect([6, 7, 8]).toContain(rows[0].value);
  });

  test("another user's habit cannot be logged", async () => {
    const habit = await createHabit();
    const { error } = await stranger.client
      .from("habit_logs")
      .insert({ habit_id: habit, log_date: now, value: 1 });
    expect(error?.code).toBe(FOREIGN_KEY_VIOLATION);
  });
});

describe("goal and schedule history", () => {
  test("a new habit has one version that covers the 7 days before it", async () => {
    const habit = await createHabit();
    expect(await versions(habit)).toEqual([
      {
        effective_from: daysAgo(7),
        target_min: 10,
        target_max: null,
        schedule_days: EVERY_DAY,
      },
    ]);
  });

  const update = (id: string, patch: Partial<TablesInsert<"habits">>) =>
    owner.client.from("habits").update(patch).eq("id", id).throwOnError();

  test("a change applies from today, a second one today replaces it", async () => {
    const habit = await createHabit({ created_at: longAgo });
    await update(habit, { target_min: 20 });
    await update(habit, { target_min: 30, schedule_days: [1, 3] });
    expect(await versions(habit)).toEqual([
      expect.objectContaining({
        effective_from: daysAgo(37),
        target_min: 10,
        schedule_days: EVERY_DAY,
      }),
      expect.objectContaining({
        effective_from: now,
        target_min: 30,
        schedule_days: [1, 3],
      }),
    ]);
  });

  test("title, icon and reminder do not create a version", async () => {
    const habit = await createHabit({ created_at: longAgo });
    await update(habit, { title: "Спорт", icon: "💪", remind_time: "08:00" });
    expect(await versions(habit)).toHaveLength(1);
  });

  test("a fix on the first day replaces the version while there is no history", async () => {
    const habit = await createHabit();
    await update(habit, { target_min: 5 });
    expect(await versions(habit)).toEqual([
      expect.objectContaining({ effective_from: daysAgo(7), target_min: 5 }),
    ]);
  });

  test("a change on the first day keeps already backdated days", async () => {
    const habit = await createHabit();
    expect((await log(habit, daysAgo(1))).error).toBeNull();
    await update(habit, { target_min: 50 });
    expect((await versions(habit)).map((v) => v.target_min)).toEqual([10, 50]);
  });

  test("archiving empties the schedule, restoring brings it back", async () => {
    const habit = await createHabit({ created_at: longAgo });
    await update(habit, { archived: true });
    expect((await versions(habit)).at(-1)?.schedule_days).toEqual([]);
    await update(habit, { archived: false });
    expect((await versions(habit)).at(-1)?.schedule_days).toEqual(EVERY_DAY);
  });

  test("the user cannot write versions", async () => {
    const habit = await createHabit();
    const insert = await owner.client.from("habit_versions").insert({
      user_id: owner.id,
      habit_id: habit,
      effective_from: daysAgo(3),
      target_min: 1,
      schedule_days: EVERY_DAY,
    });
    expect(insert.error?.code).toBe(PERMISSION_DENIED);
  });

  test("the kind cannot be changed", async () => {
    const habit = await createHabit();
    const { error } = await owner.client
      .from("habits")
      .update({ kind: "duration" })
      .eq("id", habit);
    expect(error?.code).toBe(CHECK_VIOLATION);
  });
});

test("the history view returns more than 1000 logs", async () => {
  const habit = await createHabit({ created_at: "2023-01-01T00:00:00Z" });
  const rows = Array.from({ length: 1200 }, (_, i) => ({
    user_id: owner.id,
    habit_id: habit,
    log_date: daysAgo(i),
    value: 10,
  }));
  await adminClient().from("habit_logs").insert(rows).throwOnError();
  const { logs, created_on } = await must(
    owner.client
      .from("habit_history")
      .select("logs, created_on")
      .eq("habit_id", habit)
      .single(),
  );
  expect(Object.keys(logs as object)).toHaveLength(1200);
  expect(created_on).toBe("2023-01-01");
});
