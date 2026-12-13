import { describe, expect, test } from "vitest";
import type { Task } from "@/lib/tasks/queries";
import {
  overdueOf,
  parseViewParams,
  tasksOn,
  uniqueTasks,
  viewHref,
} from "@/lib/tasks/views";

let counter = 0;
function task(fields: Partial<Task>): Task {
  counter++;
  return {
    id: `t${counter}`,
    user_id: "u",
    project_id: null,
    title: `Задача ${counter}`,
    notes: null,
    due_date: "2026-12-14",
    due_time: null,
    duration_min: null,
    priority: 4,
    status: "todo",
    position: 0,
    checklist: [],
    remind_at: null,
    completed_at: null,
    series_id: null,
    spawned_from: null,
    created_at: `2026-12-01T00:00:${String(counter).padStart(2, "0")}Z`,
    updated_at: "2026-12-01T00:00:00Z",
    task_series: null,
    ...fields,
  };
}

describe("order within a day", () => {
  test("time first, then priority, done at the bottom", () => {
    const late = task({ title: "18:00", due_time: "18:00:00" });
    const early = task({ title: "09:00", due_time: "09:00:00", priority: 4 });
    const p1 = task({ title: "P1", priority: 1 });
    const p3 = task({ title: "P3", priority: 3 });
    const done = task({ title: "done", status: "done", priority: 1 });
    const other = task({ title: "other day", due_date: "2026-12-15" });
    expect(
      tasksOn([done, p3, late, other, p1, early], "2026-12-14").map(
        (t) => t.title,
      ),
    ).toEqual(["09:00", "18:00", "P1", "P3", "done"]);
  });
});

test("overdue: open tasks before today, oldest first", () => {
  const a = task({ title: "12-10", due_date: "2026-12-10" });
  const b = task({ title: "12-12", due_date: "2026-12-12" });
  const done = task({ due_date: "2026-12-11", status: "done" });
  const inbox = task({ due_date: null });
  const todayTask = task({ due_date: "2026-12-14" });
  expect(
    overdueOf([b, done, inbox, todayTask, a], "2026-12-14").map((t) => t.title),
  ).toEqual(["12-10", "12-12"]);
});

test("uniqueTasks keeps one copy of each task", () => {
  const a = task({});
  const b = task({});
  expect(uniqueTasks([a, b], [a], undefined)).toHaveLength(2);
});

describe("the view in the address", () => {
  test("defaults to today", () => {
    expect(parseViewParams(new URLSearchParams(""))).toEqual({
      view: "today",
      day: null,
    });
    expect(parseViewParams(new URLSearchParams("view=nope&d=bad"))).toEqual({
      view: "today",
      day: null,
    });
  });

  test("reads the view and the day", () => {
    expect(
      parseViewParams(new URLSearchParams("view=week&d=2026-12-21")),
    ).toEqual({ view: "week", day: "2026-12-21" });
    expect(
      parseViewParams(new URLSearchParams("view=month&d=2026-02-30")).day,
    ).toBeNull();
  });

  test("viewHref is the reverse", () => {
    expect(viewHref("today")).toBe("/tasks");
    expect(viewHref("inbox")).toBe("/tasks?view=inbox");
    expect(viewHref("month", "2027-01-01")).toBe(
      "/tasks?view=month&d=2027-01-01",
    );
  });
});
