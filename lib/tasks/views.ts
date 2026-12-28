import { isValidDay } from "@/lib/dates";
import type { Task } from "./queries";

export const VIEWS = ["today", "week", "month", "inbox"] as const;
export type TaskView = (typeof VIEWS)[number];

export const VIEW_LABELS: Record<TaskView, string> = {
  today: "Сегодня",
  week: "Неделя",
  month: "Месяц",
  inbox: "Входящие",
};

/** `?view=week&d=2026-12-14`: the view and the day it shows (week, month, day in month). */
export function parseViewParams(params: URLSearchParams): {
  view: TaskView;
  day: string | null;
} {
  const raw = params.get("view");
  const view = VIEWS.find((v) => v === raw) ?? "today";
  const d = params.get("d");
  return { view, day: d && isValidDay(d) ? d : null };
}

export function viewHref(view: TaskView, day?: string | null): string {
  const params = new URLSearchParams();
  if (view !== "today") params.set("view", view);
  if (day) params.set("d", day);
  const query = params.toString();
  return query ? `/tasks?${query}` : "/tasks";
}

/**
 * Order within a day: open tasks first; tasks with a time by time; then by priority
 * (P1 first); then oldest first. Done tasks keep the same order at the bottom.
 */
export function compareTasks(a: Task, b: Task): number {
  const doneA = a.status === "done" ? 1 : 0;
  const doneB = b.status === "done" ? 1 : 0;
  if (doneA !== doneB) return doneA - doneB;
  if (a.due_time !== b.due_time) {
    if (a.due_time === null) return 1;
    if (b.due_time === null) return -1;
    return a.due_time < b.due_time ? -1 : 1;
  }
  return (
    a.priority - b.priority ||
    a.created_at.localeCompare(b.created_at) ||
    a.id.localeCompare(b.id)
  );
}

/** Overdue on top: oldest day first, then the usual order. */
export function compareOverdue(a: Task, b: Task): number {
  const dayA = a.due_date ?? "";
  const dayB = b.due_date ?? "";
  return dayA.localeCompare(dayB) || compareTasks(a, b);
}

/** Tasks of one day, in order. */
export function tasksOn(tasks: readonly Task[], day: string): Task[] {
  return tasks.filter((task) => task.due_date === day).sort(compareTasks);
}

/** Open tasks dated before `today`. */
export function overdueOf(tasks: readonly Task[], today: string): Task[] {
  return tasks
    .filter(
      (task) =>
        task.due_date !== null &&
        task.due_date < today &&
        task.status !== "done",
    )
    .sort(compareOverdue);
}

/** Joins lists from several queries; the same task may be in more than one. */
export function uniqueTasks(...lists: (readonly Task[] | undefined)[]): Task[] {
  const byId = new Map<string, Task>();
  for (const list of lists) {
    for (const task of list ?? []) byId.set(task.id, task);
  }
  return [...byId.values()];
}

export const PRIORITY_LABELS: Record<number, string> = {
  1: "P1",
  2: "P2",
  3: "P3",
  4: "P4",
};
