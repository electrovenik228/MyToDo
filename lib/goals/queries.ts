import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import type { Enums, Tables } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/client";
import type { GoalFormData } from "@/lib/tasks/schemas";

export type Goal = Tables<"goals">;
export type GoalPeriod = Enums<"goal_period">;

export const goalKeys = {
  all: ["goals"] as const,
  period: (period: GoalPeriod, start: string) =>
    ["goals", period, start] as const,
};

/** Goals of one week (start = Monday) or month (start = the 1st). */
export const goalsQuery = (period: GoalPeriod, start: string) =>
  queryOptions({
    queryKey: goalKeys.period(period, start),
    queryFn: async ({ signal }) => {
      const { data } = await createClient()
        .from("goals")
        .select("*")
        .eq("period", period)
        .eq("period_start", start)
        .order("created_at")
        .abortSignal(signal)
        .throwOnError();
      return data;
    },
  });

export const useGoals = (period: GoalPeriod, start: string) =>
  useQuery(goalsQuery(period, start));

/** 0–100, capped: going past the target still reads as 100%. */
export function goalPercent(
  goal: Pick<Goal, "current_value" | "target_value">,
) {
  if (goal.target_value <= 0) return 0;
  return Math.min(
    100,
    Math.round((goal.current_value / goal.target_value) * 100),
  );
}

/** "3 из 5 проектов". */
export function formatGoalValue(
  goal: Pick<Goal, "current_value" | "target_value" | "unit">,
) {
  const number = (value: number) =>
    new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(value);
  const unit = goal.unit ? ` ${goal.unit}` : "";
  return `${number(goal.current_value)} из ${number(goal.target_value)}${unit}`;
}

export function useSaveGoal(period: GoalPeriod, start: string) {
  const queryClient = useQueryClient();
  const key = goalKeys.period(period, start);
  return useMutation({
    scope: { id: "goals" },
    mutationFn: async ({
      id,
      values,
    }: {
      id?: string;
      values: GoalFormData;
    }) => {
      const row = { ...values, unit: values.unit || null };
      const supabase = createClient();
      if (id) {
        await supabase.from("goals").update(row).eq("id", id).throwOnError();
      } else {
        await supabase
          .from("goals")
          .insert({ ...row, period, period_start: start })
          .throwOnError();
      }
    },
    onMutate: async ({ id, values }) => {
      if (!id) return;
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Goal[]>(key);
      queryClient.setQueryData<Goal[]>(key, (goals) =>
        goals?.map((goal) =>
          goal.id === id
            ? { ...goal, ...values, unit: values.unit || null }
            : goal,
        ),
      );
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      toast.error("Не получилось сохранить цель. Попробуй ещё раз.");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: goalKeys.all }),
  });
}

export function useDeleteGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: "goals" },
    mutationFn: async (id: string) => {
      await createClient().from("goals").delete().eq("id", id).throwOnError();
    },
    onSuccess: () => toast.success("Цель удалена"),
    onError: () => toast.error("Не получилось удалить. Попробуй ещё раз."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: goalKeys.all }),
  });
}
