import {
  queryOptions,
  useQuery,
  type QueryClient,
} from "@tanstack/react-query";
import type { Tables } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/client";
import type { ProjectStatus } from "./labels";

export type Project = Tables<"projects">;
export type ProjectStats = {
  tasksTotal: number;
  tasksDone: number;
  income: number;
  expense: number;
};

export const NO_STATS: ProjectStats = {
  tasksTotal: 0,
  tasksDone: 0,
  income: 0,
  expense: 0,
};

/** How many operations the project page lists; totals come from project_stats. */
export const TRANSACTIONS_LIMIT = 50;

export const projectKeys = {
  all: ["projects"] as const,
  list: ["projects", "list"] as const,
  stats: ["projects", "stats"] as const,
  log: (id: string) => ["projects", "log", id] as const,
  tasks: (id: string) => ["projects", "tasks", id] as const,
  transactions: (id: string) => ["projects", "transactions", id] as const,
};

/**
 * All projects, the archive included. The board, the archive and the project page
 * share this one cache entry, so moving between them needs no loading.
 */
export const projectsQuery = queryOptions({
  queryKey: projectKeys.list,
  queryFn: async ({ signal }) => {
    const { data } = await createClient()
      .from("projects")
      .select("*")
      .order("position")
      .abortSignal(signal)
      .throwOnError();
    return data;
  },
});

const statsQuery = queryOptions({
  queryKey: projectKeys.stats,
  queryFn: async ({ signal }) => {
    const { data } = await createClient()
      .from("project_stats")
      .select("project_id, tasks_total, tasks_done, income, expense")
      .abortSignal(signal)
      .throwOnError();
    return Object.fromEntries(
      data.map((row): [string, ProjectStats] => [
        row.project_id,
        {
          tasksTotal: row.tasks_total ?? 0,
          tasksDone: row.tasks_done ?? 0,
          income: row.income ?? 0,
          expense: row.expense ?? 0,
        },
      ]),
    );
  },
});

const logQuery = (id: string) =>
  queryOptions({
    queryKey: projectKeys.log(id),
    queryFn: async ({ signal }) => {
      const { data } = await createClient()
        .from("project_status_log")
        .select("id, from_status, to_status, changed_at")
        .eq("project_id", id)
        .order("changed_at", { ascending: false })
        .abortSignal(signal)
        .throwOnError();
      return data;
    },
  });

const tasksQuery = (id: string) =>
  queryOptions({
    queryKey: projectKeys.tasks(id),
    queryFn: async ({ signal }) => {
      const { data } = await createClient()
        .from("tasks")
        .select("id, title, status, due_date")
        .eq("project_id", id)
        // The enum order is todo, in_progress, done.
        .order("status")
        .order("due_date", { nullsFirst: false })
        .order("position")
        .abortSignal(signal)
        .throwOnError();
      return data;
    },
  });

const transactionsQuery = (id: string) =>
  queryOptions({
    queryKey: projectKeys.transactions(id),
    queryFn: async ({ signal }) => {
      const { data } = await createClient()
        .from("transactions")
        .select("id, kind, amount, occurred_on, note, categories(name)")
        .eq("project_id", id)
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(TRANSACTIONS_LIMIT)
        .abortSignal(signal)
        .throwOnError();
      return data;
    },
  });

export const useProjects = () => useQuery(projectsQuery);
export const useProjectStats = () => useQuery(statsQuery);
export const useProjectLog = (id: string) => useQuery(logQuery(id));
export const useProjectTasks = (id: string) => useQuery(tasksQuery(id));
export const useProjectTransactions = (id: string) =>
  useQuery(transactionsQuery(id));

/** Cards of one column in order. Equal positions fall back to the newest first. */
export function getColumn(
  projects: readonly Project[],
  status: ProjectStatus,
): Project[] {
  return projects
    .filter((project) => project.status === status)
    .sort(
      (a, b) =>
        a.position - b.position ||
        Date.parse(b.created_at) - Date.parse(a.created_at) ||
        a.id.localeCompare(b.id),
    );
}

/** Where the project was before the archive; ideas when the log does not say. */
export async function fetchStatusBeforeArchive(
  queryClient: QueryClient,
  id: string,
): Promise<ProjectStatus> {
  const log = await queryClient.fetchQuery(logQuery(id));
  return (
    log.find(({ to_status }) => to_status === "archived")?.from_status ?? "idea"
  );
}
