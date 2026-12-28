import { queryOptions, useQuery } from "@tanstack/react-query";
import type { Tables } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/client";
import { parseRecurrence, type Recurrence } from "./schemas";

type Series = Pick<
  Tables<"task_series">,
  "recurrence" | "active" | "remind_time"
>;
export type Task = Tables<"tasks"> & { task_series: Series | null };

const SELECT = "*, task_series(recurrence, active, remind_time)";

/**
 * Every tasks query lives under ["tasks"], so one invalidation refreshes all views.
 * Lists may hold rows that no longer fit after an optimistic change: each view
 * filters its rows itself (lib/tasks/views.ts).
 */
export const taskKeys = {
  all: ["tasks"] as const,
  range: (from: string, to: string) => ["tasks", "range", from, to] as const,
  overdue: (today: string) => ["tasks", "overdue", today] as const,
  inbox: ["tasks", "inbox"] as const,
  project: (id: string) => ["tasks", "project", id] as const,
};

/** All tasks dated from `from` to `to`, done ones included. */
export const rangeQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: taskKeys.range(from, to),
    queryFn: async ({ signal }) => {
      const { data } = await createClient()
        .from("tasks")
        .select(SELECT)
        .gte("due_date", from)
        .lte("due_date", to)
        .abortSignal(signal)
        .throwOnError();
      return data;
    },
  });

/** Open tasks dated before today. */
export const overdueQuery = (today: string) =>
  queryOptions({
    queryKey: taskKeys.overdue(today),
    queryFn: async ({ signal }) => {
      const { data } = await createClient()
        .from("tasks")
        .select(SELECT)
        .lt("due_date", today)
        .neq("status", "done")
        .abortSignal(signal)
        .throwOnError();
      return data;
    },
  });

/** Open tasks without a date. */
export const inboxQuery = queryOptions({
  queryKey: taskKeys.inbox,
  queryFn: async ({ signal }) => {
    const { data } = await createClient()
      .from("tasks")
      .select(SELECT)
      .is("due_date", null)
      .neq("status", "done")
      .order("created_at", { ascending: false })
      .abortSignal(signal)
      .throwOnError();
    return data;
  },
});

/** All tasks of a project, done ones included. */
export const projectTasksQuery = (id: string) =>
  queryOptions({
    queryKey: taskKeys.project(id),
    queryFn: async ({ signal }) => {
      const { data } = await createClient()
        .from("tasks")
        .select(SELECT)
        .eq("project_id", id)
        .abortSignal(signal)
        .throwOnError();
      return data;
    },
  });

export const useTaskRange = (from: string, to: string) =>
  useQuery(rangeQuery(from, to));
export const useOverdueTasks = (today: string) => useQuery(overdueQuery(today));
export const useInboxTasks = () => useQuery(inboxQuery);
export const useProjectTaskList = (id: string) =>
  useQuery(projectTasksQuery(id));

/** The rule of a task that still repeats, or null. */
export function activeRecurrence(task: Task): Recurrence | null {
  if (!task.series_id || !task.task_series?.active) return null;
  return parseRecurrence(task.task_series.recurrence);
}
