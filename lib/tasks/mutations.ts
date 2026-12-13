import {
  useMutation,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { toast } from "sonner";
import type { TablesInsert, TablesUpdate } from "@/lib/database.types";
import { formatDay, today, zonedMoment } from "@/lib/dates";
import { projectKeys } from "@/lib/projects/queries";
import { createClient } from "@/lib/supabase/client";
import { activeRecurrence, taskKeys, type Task } from "./queries";
import { nextOccurrence } from "./recurrence";
import type {
  ChecklistItem,
  Recurrence,
  TaskFormData,
  TaskStatus,
} from "./schemas";

// Changes run one after another, so the last one wins in the database too.
const scope = { id: "tasks" };

/** "только эту" or "все следующие" for a recurring task. */
export type EditScope = "one" | "series";

type Snapshot = { previous: [QueryKey, Task[] | undefined][] };

/** Applies a change to every cached task list at once. */
async function patchLists(
  queryClient: QueryClient,
  update: (tasks: Task[]) => Task[],
): Promise<Snapshot> {
  await queryClient.cancelQueries({ queryKey: taskKeys.all });
  const previous = queryClient.getQueriesData<Task[]>({
    queryKey: taskKeys.all,
  });
  queryClient.setQueriesData<Task[]>(
    { queryKey: taskKeys.all },
    (tasks) => tasks && update(tasks),
  );
  return { previous };
}

const patchTasks =
  (ids: Set<string>, patch: Partial<Task>) => (tasks: Task[]) =>
    tasks.map((task) => (ids.has(task.id) ? { ...task, ...patch } : task));

function useTaskCache() {
  const queryClient = useQueryClient();
  return {
    queryClient,
    rollback: (message: string, context: Snapshot | undefined) => {
      for (const [key, data] of context?.previous ?? []) {
        queryClient.setQueryData(key, data);
      }
      toast.error(message);
    },
    refresh: () => {
      // A refetch in the middle of the next change would bring back old data.
      if (queryClient.isMutating() > 1) return;
      void queryClient.invalidateQueries({ queryKey: projectKeys.stats });
      return queryClient.invalidateQueries({ queryKey: taskKeys.all });
    },
  };
}

const unchecked = (checklist: ChecklistItem[]) =>
  checklist.map((item) => ({ ...item, done: false }));

function remindAt(values: TaskFormData): string | null {
  return values.due_date && values.remind_time
    ? zonedMoment(values.due_date, values.remind_time)
    : null;
}

/** Task columns from the form; status is handled separately. */
function taskFields(values: TaskFormData) {
  return {
    title: values.title,
    notes: values.notes || null,
    project_id: values.project_id,
    due_date: values.due_date,
    due_time: values.due_time,
    duration_min: values.duration_min,
    priority: values.priority,
    checklist: values.checklist,
    remind_at: remindAt(values),
  } satisfies TablesUpdate<"tasks">;
}

function seriesFields(values: TaskFormData, recurrence: Recurrence) {
  return {
    title: values.title,
    notes: values.notes || null,
    project_id: values.project_id,
    due_time: values.due_time,
    duration_min: values.duration_min,
    priority: values.priority,
    checklist: unchecked(values.checklist),
    remind_time: values.remind_time,
    recurrence,
  } satisfies TablesInsert<"task_series">;
}

async function createSeries(values: TaskFormData, recurrence: Recurrence) {
  const { data } = await createClient()
    .from("task_series")
    .insert(seriesFields(values, recurrence))
    .select("id")
    .single()
    .throwOnError();
  return data.id;
}

async function endSeries(id: string) {
  await createClient()
    .from("task_series")
    .update({ active: false })
    .eq("id", id)
    .throwOnError();
}

/** The date of the occurrence after this one, if the task repeats. */
function nextDue(task: Task): string | undefined {
  const rule = activeRecurrence(task);
  if (!rule || !task.due_date) return undefined;
  return nextOccurrence(rule, task.due_date, today());
}

/** Where the task went, for toasts: "на сегодня", "на 15 дек", "во Входящие". */
export function dayPhrase(day: string | null): string {
  if (day === null) return "во Входящие";
  if (day === today()) return "на сегодня";
  return `на ${formatDay(day)}`;
}

export function useCreateTask() {
  const { refresh } = useTaskCache();
  return useMutation({
    scope,
    mutationFn: async (values: TaskFormData) => {
      const series_id = values.recurrence
        ? await createSeries(values, values.recurrence)
        : null;
      const done = values.status === "done";
      try {
        const { data } = await createClient()
          .from("tasks")
          .insert({
            ...taskFields(values),
            series_id,
            status: values.status,
            completed_at: done ? new Date().toISOString() : null,
          })
          .select()
          .single()
          .throwOnError();
        return data;
      } catch (error) {
        // Two requests without a transaction: do not leave an empty series behind.
        if (series_id) {
          await createClient().from("task_series").delete().eq("id", series_id);
        }
        throw error;
      }
    },
    onSuccess: (task) => {
      toast.success(`Задача добавлена ${dayPhrase(task.due_date)}`);
    },
    onError: () => toast.error("Не получилось добавить. Попробуй ещё раз."),
    onSettled: refresh,
  });
}

/** Done ↔ open, with «Отменить» in the toast. */
export function useToggleTask() {
  const { queryClient, rollback, refresh } = useTaskCache();

  const reopen = useMutation({
    scope,
    mutationFn: async ({
      task,
      status,
    }: {
      task: Task;
      status: TaskStatus;
    }) => {
      await createClient()
        .rpc("reopen_task", {
          p_id: task.id,
          p_status: status === "done" ? "todo" : status,
        })
        .throwOnError();
    },
    onMutate: ({ task, status }) =>
      patchLists(queryClient, (tasks) =>
        patchTasks(new Set([task.id]), {
          status: status === "done" ? "todo" : status,
          completed_at: null,
        })(tasks).filter(
          // The occurrence it created goes away with it.
          (other) =>
            !(other.spawned_from === task.id && other.status !== "done"),
        ),
      ),
    onError: (_error, _vars, context) =>
      rollback("Не получилось вернуть задачу. Попробуй ещё раз.", context),
    onSettled: refresh,
  });

  const complete = useMutation({
    scope,
    mutationFn: async (task: Task) => {
      const { data } = await createClient()
        .rpc("complete_task", { p_id: task.id, p_next_due: nextDue(task) })
        .throwOnError();
      return data;
    },
    onMutate: (task) =>
      patchLists(
        queryClient,
        patchTasks(new Set([task.id]), {
          status: "done",
          completed_at: new Date().toISOString(),
        }),
      ),
    onSuccess: (next, task) => {
      const following = next[0];
      toast.success(
        following
          ? `Готово. Следующая ${dayPhrase(following.due_date)}`
          : "Готово",
        {
          action: {
            label: "Отменить",
            onClick: () => reopen.mutate({ task, status: task.status }),
          },
        },
      );
    },
    onError: (_error, _task, context) =>
      rollback("Не получилось отметить. Попробуй ещё раз.", context),
    onSettled: refresh,
  });

  return (task: Task) => {
    if (task.status === "done") {
      reopen.mutate({ task, status: "todo" });
    } else {
      complete.mutate(task);
    }
  };
}

export type DateChange = { id: string; due_date: string | null };

type Move = {
  changes: DateChange[];
  /** Toast text; with `undo` the toast offers «Отменить». */
  message?: string;
  undo?: DateChange[];
};

/** Moves tasks to other days: drag, the move menu, all overdue to today. */
export function useMoveTasks() {
  const { queryClient, rollback, refresh } = useTaskCache();
  const mutation = useMutation({
    scope,
    mutationFn: async ({ changes }: Move) => {
      await createClient()
        .rpc("set_task_dates", { p_changes: changes })
        .throwOnError();
    },
    onMutate: ({ changes }) => {
      const dates = new Map(changes.map((c) => [c.id, c.due_date]));
      return patchLists(queryClient, (tasks) =>
        tasks.map((task) => {
          if (!dates.has(task.id)) return task;
          const due_date = dates.get(task.id) ?? null;
          return due_date === null
            ? { ...task, due_date, due_time: null, remind_at: null }
            : { ...task, due_date };
        }),
      );
    },
    onSuccess: (_data, { message, undo }) => {
      if (!message) return;
      toast.success(message, {
        action: undo && {
          label: "Отменить",
          onClick: () => mutation.mutate({ changes: undo }),
        },
      });
    },
    onError: (_error, _move, context) =>
      rollback("Не получилось перенести. Попробуй ещё раз.", context),
    onSettled: refresh,
  });

  return {
    /** One task to a day, with undo. */
    moveTask: (task: Task, day: string | null) => {
      if (task.due_date === day) return;
      mutation.mutate({
        changes: [{ id: task.id, due_date: day }],
        message: `Перенесено ${dayPhrase(day)}`,
        undo: [{ id: task.id, due_date: task.due_date }],
      });
    },
    /** All the given tasks to today, with undo. */
    moveAllToToday: (tasks: readonly Task[]) => {
      const day = today();
      mutation.mutate({
        changes: tasks.map(({ id }) => ({ id, due_date: day })),
        message: `Перенесено на сегодня: ${tasks.length}`,
        undo: tasks.map(({ id, due_date }) => ({ id, due_date })),
      });
    },
    isPending: mutation.isPending,
  };
}

export function useUpdateTask() {
  const { refresh } = useTaskCache();
  return useMutation({
    scope,
    mutationFn: async ({
      task,
      values,
      editScope,
    }: {
      task: Task;
      values: TaskFormData;
      editScope: EditScope;
    }) => {
      const supabase = createClient();
      const rule = activeRecurrence(task);
      const patch: TablesUpdate<"tasks"> = taskFields(values);

      if (!rule && values.recurrence) {
        patch.series_id = await createSeries(values, values.recurrence);
      } else if (rule && task.series_id && !values.recurrence) {
        // No longer repeats: this occurrence becomes a one-off, the series ends.
        await endSeries(task.series_id);
        patch.series_id = null;
      } else if (rule && task.series_id && values.recurrence) {
        if (editScope === "series" || !sameRule(rule, values.recurrence)) {
          await supabase
            .from("task_series")
            .update(seriesFields(values, values.recurrence))
            .eq("id", task.series_id)
            .throwOnError();
        }
      }

      // Status: between open ones a plain update; to and from done the functions,
      // so that a recurring task gets its next occurrence.
      const wasDone = task.status === "done";
      const isDone = values.status === "done";
      if (!wasDone && !isDone) patch.status = values.status;

      const { data } = await supabase
        .from("tasks")
        .update(patch)
        .eq("id", task.id)
        .select("*, task_series(recurrence, active, remind_time)")
        .single()
        .throwOnError();

      if (!wasDone && isDone) {
        await supabase
          .rpc("complete_task", {
            p_id: task.id,
            p_next_due: data.due_date
              ? nextOccurrenceOf(data, values.recurrence)
              : undefined,
          })
          .throwOnError();
      } else if (wasDone && !isDone) {
        await supabase
          .rpc("reopen_task", { p_id: task.id, p_status: values.status })
          .throwOnError();
      }
    },
    onSuccess: () => toast.success("Сохранено"),
    onError: () => toast.error("Не получилось сохранить. Попробуй ещё раз."),
    onSettled: refresh,
  });
}

function nextOccurrenceOf(task: Task, rule: Recurrence | null) {
  return rule && task.due_date
    ? nextOccurrence(rule, task.due_date, today())
    : undefined;
}

export function sameRule(a: Recurrence, b: Recurrence): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function useDeleteTask() {
  const { queryClient, rollback, refresh } = useTaskCache();
  return useMutation({
    scope,
    mutationFn: async ({
      task,
      editScope,
    }: {
      task: Task;
      editScope: EditScope;
    }) => {
      const supabase = createClient();
      const next = nextDue(task);
      if (editScope === "one" && next) {
        await supabase
          .rpc("skip_task", { p_id: task.id, p_next_due: next })
          .throwOnError();
        return;
      }
      await supabase.from("tasks").delete().eq("id", task.id).throwOnError();
      if (task.series_id && editScope === "series") {
        await endSeries(task.series_id);
      }
    },
    onMutate: ({ task }) =>
      patchLists(queryClient, (tasks) =>
        tasks.filter((other) => other.id !== task.id),
      ),
    onSuccess: () => toast.success("Задача удалена"),
    onError: (_error, _vars, context) =>
      rollback("Не получилось удалить. Попробуй ещё раз.", context),
    onSettled: refresh,
  });
}

/** Ticks a checklist item right in the list. */
export function useSetChecklist() {
  const { queryClient, rollback, refresh } = useTaskCache();
  return useMutation({
    scope,
    mutationFn: async ({
      task,
      checklist,
    }: {
      task: Task;
      checklist: ChecklistItem[];
    }) => {
      await createClient()
        .from("tasks")
        .update({ checklist })
        .eq("id", task.id)
        .throwOnError();
    },
    onMutate: ({ task, checklist }) =>
      patchLists(queryClient, patchTasks(new Set([task.id]), { checklist })),
    onError: (_error, _vars, context) =>
      rollback("Не получилось сохранить. Попробуй ещё раз.", context),
    onSettled: refresh,
  });
}
