import { describe, expect, test } from "vitest";
import { addDays, today as bishkekToday } from "@/lib/dates";
import {
  getHeatmap,
  HALF,
  HEATMAP_WEEKS,
  splitHeatmap,
  summarize,
} from "@/lib/habits/heatmap";
import type { HabitHistory, HabitVersion } from "@/lib/habits/schemas";
import {
  dayState,
  getStreaks,
  isDone,
  isScheduled,
  ruleOn,
} from "@/lib/habits/streaks";

const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

const version = (
  effective_from: string,
  fields: Partial<HabitVersion> = {},
): HabitVersion => ({
  effective_from,
  target_min: 10,
  target_max: null,
  schedule_days: EVERY_DAY,
  ...fields,
});

function habit(
  logs: Record<string, number>,
  fields: Partial<HabitHistory> = {},
): HabitHistory {
  return {
    habit_id: "00000000-0000-4000-8000-000000000000",
    created_on: "2026-01-01",
    versions: [version("2025-12-25")],
    logs,
    ...fields,
  };
}

/** The same value on every day from `from` to `to`. */
function run(from: string, to: string, value = 10): Record<string, number> {
  const logs: Record<string, number> = {};
  for (let day = from; day <= to; day = addDays(day, 1)) logs[day] = value;
  return logs;
}

// 2026-12-14 is a Monday.
describe("completion", () => {
  test("reached at the goal, not below it", () => {
    const h = habit({ "2026-12-14": 9, "2026-12-15": 10, "2026-12-16": 11 });
    expect(isDone(h, "2026-12-14")).toBe(false);
    expect(isDone(h, "2026-12-15")).toBe(true);
    expect(isDone(h, "2026-12-16")).toBe(true);
  });

  test("a duration range counts from its lower bound", () => {
    const versions = [
      version("2026-01-01", { target_min: 60, target_max: 120 }),
    ];
    const h = habit(
      { "2026-12-14": 59, "2026-12-15": 60, "2026-12-16": 200 },
      { versions },
    );
    expect(
      ["2026-12-14", "2026-12-15", "2026-12-16"].map((d) => isDone(h, d)),
    ).toEqual([false, true, true]);
  });
});

describe("streaks", () => {
  test("no logs", () => {
    expect(getStreaks(habit({}), "2026-12-16")).toEqual({
      current: 0,
      best: 0,
    });
  });

  test("a missed day resets the current streak, the best one stays", () => {
    const h = habit({
      ...run("2026-12-01", "2026-12-05"),
      ...run("2026-12-07", "2026-12-08"),
    });
    expect(getStreaks(h, "2026-12-08")).toEqual({ current: 2, best: 5 });
    expect(getStreaks(h, "2026-12-10")).toEqual({ current: 0, best: 5 });
  });

  test("a day below the goal is a miss", () => {
    const h = habit({
      ...run("2026-12-01", "2026-12-05"),
      "2026-12-03": 9,
    });
    expect(getStreaks(h, "2026-12-05")).toEqual({ current: 2, best: 2 });
  });

  test("today not done or half done yet does not break it", () => {
    const h = habit(run("2026-12-10", "2026-12-15"));
    expect(getStreaks(h, "2026-12-16").current).toBe(6);
    h.logs["2026-12-16"] = 4;
    expect(getStreaks(h, "2026-12-16").current).toBe(6);
    h.logs["2026-12-16"] = 10;
    expect(getStreaks(h, "2026-12-16").current).toBe(7);
  });

  test("yesterday not done does break it", () => {
    const h = habit(run("2026-12-10", "2026-12-14"));
    expect(getStreaks(h, "2026-12-16").current).toBe(0);
  });

  const weekdays = [version("2025-12-25", { schedule_days: [1, 2, 3, 4, 5] })];

  test("days outside the schedule do not break it", () => {
    // Friday, then Monday.
    const h = habit(
      { "2026-12-11": 10, "2026-12-14": 10 },
      { versions: weekdays },
    );
    expect(isScheduled(h, "2026-12-12")).toBe(false);
    expect(getStreaks(h, "2026-12-14")).toEqual({ current: 2, best: 2 });
  });

  test("a completed day outside the schedule adds to it, a partial one does not", () => {
    const h = habit(
      { "2026-12-11": 10, "2026-12-12": 10, "2026-12-13": 3, "2026-12-14": 10 },
      { versions: weekdays },
    );
    expect(getStreaks(h, "2026-12-14").current).toBe(3);
  });

  test("backfilling a missed day joins two runs", () => {
    const h = habit({
      ...run("2026-12-08", "2026-12-12"),
      ...run("2026-12-14", "2026-12-16"),
    });
    expect(getStreaks(h, "2026-12-16")).toEqual({ current: 3, best: 5 });
    h.logs["2026-12-13"] = 10;
    expect(getStreaks(h, "2026-12-16")).toEqual({ current: 9, best: 9 });
  });

  test("runs across the year boundary and 29 February", () => {
    expect(
      getStreaks(habit(run("2026-12-30", "2027-01-02")), "2027-01-02").current,
    ).toBe(4);
    const leap = habit(run("2028-02-27", "2028-03-01"));
    expect(getStreaks(leap, "2028-03-01").current).toBe(4);
  });

  test("the day changes at Bishkek midnight", () => {
    const h = habit(run("2026-12-10", "2026-12-14"));
    // 23:59 on the 15th and 00:00 on the 16th in Bishkek (UTC+6).
    const before = bishkekToday(new Date("2026-12-15T17:59:59Z"));
    const after = bishkekToday(new Date("2026-12-15T18:00:00Z"));
    expect(getStreaks(h, before).current).toBe(5);
    expect(getStreaks(h, after).current).toBe(0);
  });
});

describe("days before the habit was created", () => {
  const h = habit(
    { "2026-12-10": 10, "2026-12-12": 10, "2026-12-14": 10 },
    { created_on: "2026-12-14", versions: [version("2026-12-07")] },
  );

  test("logged ones count, the others are not misses", () => {
    expect(getStreaks(h, "2026-12-14")).toEqual({ current: 3, best: 3 });
  });

  test("a partial one is not a miss either", () => {
    const partial = { ...h, logs: { ...h.logs, "2026-12-11": 2 } };
    expect(getStreaks(partial, "2026-12-14").current).toBe(3);
  });

  test("they look neutral unless logged", () => {
    expect(dayState(h, "2026-12-12")).toBe("done");
    expect(dayState(h, "2026-12-13")).toBe("off");
    expect(dayState(h, "2025-06-01")).toBe("off");
    expect(dayState(h, "2026-12-15")).toBe("missed");
  });
});

describe("goal and schedule changes", () => {
  test("the rule of a day is the latest one that had started", () => {
    const versions = [
      version("2026-12-01"),
      version("2026-12-10", { target_min: 20 }),
      version("2026-12-15", { target_min: 30 }),
    ];
    const at = (day: string) => ruleOn(versions, day).target_min;
    expect(at("2026-11-01")).toBe(10);
    expect(at("2026-12-09")).toBe(10);
    expect(at("2026-12-10")).toBe(20);
    expect(at("2026-12-14")).toBe(20);
    expect(at("2026-12-15")).toBe(30);
  });

  test("a higher goal does not take past days away", () => {
    const h = habit(run("2026-12-10", "2026-12-15"), {
      versions: [
        version("2025-12-25"),
        version("2026-12-16", { target_min: 20 }),
      ],
    });
    expect(getStreaks(h, "2026-12-16")).toEqual({ current: 6, best: 6 });
    // Today follows the new goal.
    h.logs["2026-12-16"] = 10;
    expect(getStreaks(h, "2026-12-16").current).toBe(6);
    h.logs["2026-12-16"] = 20;
    expect(getStreaks(h, "2026-12-16").current).toBe(7);
  });

  test("a lower goal does not turn past misses into completed days", () => {
    const h = habit(run("2026-12-10", "2026-12-15", 5), {
      versions: [
        version("2025-12-25"),
        version("2026-12-16", { target_min: 5 }),
      ],
    });
    expect(getStreaks(h, "2026-12-16")).toEqual({ current: 0, best: 0 });
  });

  test("a wider schedule does not create misses in the past", () => {
    const h = habit(
      { "2026-12-11": 10, "2026-12-14": 10, "2026-12-15": 10 },
      {
        versions: [
          version("2025-12-25", { schedule_days: [1, 2, 3, 4, 5] }),
          version("2026-12-15"),
        ],
      },
    );
    expect(getStreaks(h, "2026-12-15").current).toBe(3);
  });

  test("a narrower schedule does not forgive past misses", () => {
    const h = habit(
      { "2026-12-11": 10, "2026-12-14": 10 },
      {
        versions: [
          version("2025-12-25"),
          version("2026-12-14", { schedule_days: [1] }),
        ],
      },
    );
    expect(getStreaks(h, "2026-12-14").current).toBe(1);
  });

  test("the archive is a pause", () => {
    const h = habit(
      {
        ...run("2026-11-01", "2026-11-05"),
        ...run("2026-12-14", "2026-12-15"),
      },
      {
        versions: [
          version("2025-12-25"),
          // Archived on a day that was already done.
          version("2026-11-05", { schedule_days: [] }),
          version("2026-12-14"),
        ],
      },
    );
    expect(getStreaks(h, "2026-12-15")).toEqual({ current: 7, best: 7 });
    expect(dayState(h, "2026-11-20")).toBe("off");
  });
});

describe("heatmap", () => {
  const h = habit(
    { "2026-12-14": 10, "2026-12-15": 3 },
    { created_on: "2026-12-12" },
  );
  const weeks = getHeatmap(h, "2026-12-16");

  test("53 weeks from Monday, the last one ends today", () => {
    expect(weeks).toHaveLength(HEATMAP_WEEKS);
    expect(weeks[0].days[0].day).toBe("2025-12-15");
    expect(weeks[0].days).toHaveLength(7);
    expect(weeks.at(-1)?.days).toEqual([
      { day: "2026-12-14", state: "done" },
      { day: "2026-12-15", state: "started" },
      { day: "2026-12-16", state: "missed" },
    ]);
  });

  test("each month is named once", () => {
    const months = weeks.flatMap(({ month }) => month ?? []);
    expect(months).toHaveLength(12);
    expect(months[0]).toMatch(/^янв/);
    expect(months.join()).not.toContain(".");
  });

  test("a month that starts at the edge of a half moves to the next one", () => {
    // 1 July 2026 is in the last column of the first half.
    const full = getHeatmap(h, "2026-12-28");
    expect(full[HALF - 1].month).toBe("июль");
    const [first, second] = splitHeatmap(full);
    expect(first).toHaveLength(HALF);
    expect(second).toHaveLength(HEATMAP_WEEKS - HALF);
    expect(first.at(-1)?.month).toBeNull();
    expect(second[0].month).toBe("июль");
  });

  test("the summary leaves out neutral days and today", () => {
    // Missed: 12, 13 and the half-done 15.
    expect(summarize(weeks, "2026-12-16")).toEqual({ done: 1, missed: 3 });
  });
});
