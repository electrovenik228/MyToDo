import {
  queryOptions,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useMemo, useSyncExternalStore } from "react";
import { toast } from "sonner";
import type { Tables } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/client";
import {
  createLogStore,
  logKey,
  NO_PENDING,
  toggledValue,
  type LogStore,
  type PendingLogs,
} from "./log-store";
import { historySchema, MAX_VALUE, STEP, type HabitHistory } from "./schemas";
import { ruleOn } from "./streaks";

export type Habit = Tables<"habits">;
type Histories = Record<string, HabitHistory>;

export const habitKeys = {
  all: ["habits"] as const,
  list: ["habits", "list"] as const,
  history: ["habits", "history"] as const,
};

/** All habits, archived ones included, in the order they were created. */
const habitsQuery = queryOptions({
  queryKey: habitKeys.list,
  queryFn: async ({ signal }) => {
    const { data } = await createClient()
      .from("habits")
      .select("*")
      .order("created_at")
      .order("id")
      .abortSignal(signal)
      .throwOnError();
    return data;
  },
});

/** Rules and logged days of every habit, by habit id. */
const historyQuery = queryOptions({
  queryKey: habitKeys.history,
  queryFn: async ({ signal }): Promise<Histories> => {
    const { data } = await createClient()
      .from("habit_history")
      .select("habit_id, created_on, versions, logs")
      .abortSignal(signal)
      .throwOnError();
    return Object.fromEntries(
      historySchema
        .array()
        .parse(data)
        .map((history) => [history.habit_id, history]),
    );
  },
});

function withLog(
  history: HabitHistory,
  day: string,
  value: number,
): HabitHistory {
  const logs = { ...history.logs };
  if (value > 0) logs[day] = value;
  else delete logs[day];
  return { ...history, logs };
}

/** Longer than this and the phone has most likely lost the network. */
const SAVE_TIMEOUT_MS = 15_000;

function createStoreFor(queryClient: QueryClient): LogStore {
  return createLogStore({
    read: (habitId, day) =>
      queryClient.getQueryData(historyQuery.queryKey)?.[habitId]?.logs[day] ??
      0,
    send: async (habit_id, log_date, value) => {
      await createClient()
        .from("habit_logs")
        .upsert(
          { habit_id, log_date, value },
          { onConflict: "habit_id,log_date" },
        )
        .abortSignal(AbortSignal.timeout(SAVE_TIMEOUT_MS))
        .throwOnError();
    },
    write: (habitId, day, value) => {
      queryClient.setQueryData(historyQuery.queryKey, (all) => {
        const history = all?.[habitId];
        return history
          ? { ...all, [habitId]: withLog(history, day, value) }
          : all;
      });
    },
    reload: () =>
      queryClient.invalidateQueries({ queryKey: habitKeys.history }),
    onError: () => {
      toast.error("Не получилось отметить. Попробуй ещё раз.");
      // A timed-out request may have reached the server after all.
      void queryClient.invalidateQueries({ queryKey: habitKeys.history });
    },
  });
}

// One store for all screens of the app: Рутина and Главная show the same values.
const stores = new WeakMap<QueryClient, LogStore>();
function getStore(queryClient: QueryClient): LogStore {
  let store = stores.get(queryClient);
  if (!store) {
    store = createStoreFor(queryClient);
    stores.set(queryClient, store);
  }
  return store;
}

function applyPending(all: Histories, pending: PendingLogs): Histories {
  if (pending.size === 0) return all;
  const result = { ...all };
  for (const [key, value] of pending) {
    const [habitId, day] = key.split(":");
    const history = result[habitId];
    if (history) result[habitId] = withLog(history, day, value);
  }
  return result;
}

export type HabitWithHistory = { habit: Habit; history: HabitHistory };

/** Habits with their history, unsaved taps included. */
export function useHabits() {
  const store = getStore(useQueryClient());
  const habits = useQuery(habitsQuery);
  const histories = useQuery(historyQuery);
  const pending = useSyncExternalStore(
    store.subscribe,
    store.getPending,
    () => NO_PENDING,
  );

  const data = useMemo(() => {
    if (!habits.data || !histories.data) return undefined;
    const all = applyPending(histories.data, pending);
    // A habit added a moment ago may still be missing from the older answer.
    return habits.data.flatMap((habit): HabitWithHistory[] =>
      all[habit.id] ? [{ habit, history: all[habit.id] }] : [],
    );
  }, [habits.data, histories.data, pending]);

  return {
    data,
    isError: !data && (habits.isError || histories.isError),
    refetch: () => {
      void habits.refetch();
      void histories.refetch();
    },
  };
}

/** Changes of one habit on one day. */
export function useLogHabit({ habit, history }: HabitWithHistory, day: string) {
  const store = getStore(useQueryClient());
  const change = (update: (value: number) => number) =>
    store.change(habit.id, day, update);

  return {
    set: (value: number) => change(() => value),
    /** direction: 1 for +, −1 for −. */
    step: (direction: 1 | -1) =>
      change((value) =>
        Math.min(
          MAX_VALUE[habit.kind],
          Math.max(0, value + direction * STEP[habit.kind]),
        ),
      ),
    toggle: () => {
      const target = ruleOn(history.versions, day).target_min;
      const previous = change((value) => toggledValue(value, target));
      // A yes/no habit is undone by the same tap; a number would be lost.
      if (habit.kind === "boolean") return;
      toast.success(previous >= target ? "Отметка снята" : "Готово", {
        id: logKey(habit.id, day),
        action: {
          label: "Отменить",
          onClick: () => change(() => previous),
        },
      });
    },
  };
}
