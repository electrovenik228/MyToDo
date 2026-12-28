import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { habitKeys, type Habit } from "./queries";
import { EXAMPLE_HABITS, type HabitFormData } from "./schemas";

const scope = { id: "habits" };

function useRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: habitKeys.all });
}

export function useSaveHabit() {
  const refresh = useRefresh();
  return useMutation({
    scope,
    mutationFn: async ({
      id,
      values,
    }: {
      id?: string;
      values: HabitFormData;
    }) => {
      const table = createClient().from("habits");
      if (id) await table.update(values).eq("id", id).throwOnError();
      else await table.insert(values).throwOnError();
    },
    onSuccess: (_data, { id }) =>
      toast.success(id ? "Сохранено" : "Привычка добавлена"),
    onError: () => toast.error("Не получилось сохранить. Попробуй ещё раз."),
    onSettled: refresh,
  });
}

export function useAddExamples() {
  const refresh = useRefresh();
  return useMutation({
    scope,
    mutationFn: async () => {
      await createClient()
        .from("habits")
        .insert([...EXAMPLE_HABITS])
        .throwOnError();
    },
    onError: () => toast.error("Не получилось добавить. Попробуй ещё раз."),
    onSettled: refresh,
  });
}

/** To the archive and back, with «Отменить» after archiving. */
export function useArchiveHabit() {
  const refresh = useRefresh();
  const mutation = useMutation({
    scope,
    mutationFn: async ({
      habit,
      archived,
    }: {
      habit: Habit;
      archived: boolean;
    }) => {
      await createClient()
        .from("habits")
        .update({ archived })
        .eq("id", habit.id)
        .throwOnError();
    },
    onSuccess: (_data, { habit, archived }) =>
      toast.success(
        archived ? "Привычка в архиве" : "Привычка снова в рутине",
        {
          action: archived
            ? {
                label: "Отменить",
                onClick: () => mutation.mutate({ habit, archived: false }),
              }
            : undefined,
        },
      ),
    onError: () => toast.error("Не получилось сохранить. Попробуй ещё раз."),
    onSettled: refresh,
  });
  return mutation;
}
