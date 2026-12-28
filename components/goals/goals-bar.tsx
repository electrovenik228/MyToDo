"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Minus, Plus, Target } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Field } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatGoalValue,
  goalPercent,
  useDeleteGoal,
  useGoals,
  useSaveGoal,
  type Goal,
  type GoalPeriod,
} from "@/lib/goals/queries";
import {
  goalFormSchema,
  type GoalFormData,
  type GoalFormInput,
} from "@/lib/tasks/schemas";
import { cn } from "@/lib/utils";

const PERIOD_LABELS: Record<GoalPeriod, string> = {
  week: "Цели недели",
  month: "Цели месяца",
};

/** Goals at the top of Неделя and Месяц (FR-T-05), edited in place. */
export function GoalsBar({
  period,
  start,
}: {
  period: GoalPeriod;
  start: string;
}) {
  const { data: goals, isError } = useGoals(period, start);
  const [adding, setAdding] = useState(false);

  return (
    <section aria-label={PERIOD_LABELS[period]} className="mb-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-medium text-muted-foreground">
          {PERIOD_LABELS[period]}
        </h2>
        {!adding && (
          <Button
            variant="ghost"
            className="h-11 px-3"
            onClick={() => setAdding(true)}
          >
            <Plus aria-hidden />
            Цель
          </Button>
        )}
      </div>
      {!goals ? (
        isError ? (
          <p className="text-sm text-muted-foreground">Цели не загрузились.</p>
        ) : (
          <Skeleton className="h-16 w-full" />
        )
      ) : (
        <ul className="flex flex-col gap-2">
          {goals.map((goal) => (
            <GoalItem key={goal.id} goal={goal} period={period} start={start} />
          ))}
          {adding && (
            <li>
              <GoalForm
                period={period}
                start={start}
                onDone={() => setAdding(false)}
              />
            </li>
          )}
          {goals.length === 0 && !adding && (
            <li className="flex items-center gap-2 rounded-xl border border-dashed px-3 py-3 text-sm text-muted-foreground">
              <Target className="size-4" aria-hidden />
              {period === "week"
                ? "Цели на неделю нет: например, «Закрыть 5 задач»."
                : "Цели на месяц нет: например, «Закрыть 2 проекта»."}
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

export function GoalProgress({ goal }: { goal: Goal }) {
  const percent = goalPercent(goal);
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label={`${goal.title}: ${formatGoalValue(goal)}`}
      className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
    >
      <div
        className="h-full rounded-full bg-brand transition-[width]"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

function GoalItem({
  goal,
  period,
  start,
}: {
  goal: Goal;
  period: GoalPeriod;
  start: string;
}) {
  const [editing, setEditing] = useState(false);
  const save = useSaveGoal(period, start);
  const done = goal.current_value >= goal.target_value;

  if (editing) {
    return (
      <li>
        <GoalForm
          goal={goal}
          period={period}
          start={start}
          onDone={() => setEditing(false)}
        />
      </li>
    );
  }

  const step = (delta: number) =>
    save.mutate({
      id: goal.id,
      values: {
        title: goal.title,
        current_value: Math.max(0, goal.current_value + delta),
        target_value: goal.target_value,
        unit: goal.unit ?? "",
      },
    });

  return (
    <li
      className="flex items-center gap-1 rounded-xl border py-1 pr-1 pl-3"
      data-testid="goal"
    >
      <button
        type="button"
        className="min-w-0 flex-1 py-1 text-left"
        onClick={() => setEditing(true)}
        aria-label={`Изменить цель: ${goal.title}`}
      >
        <span className="flex items-baseline justify-between gap-2">
          <span className={cn("truncate", done && "text-brand")}>
            {goal.title}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {formatGoalValue(goal)}
          </span>
        </span>
        <span className="mt-1.5 block">
          <GoalProgress goal={goal} />
        </span>
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label="Минус один"
        disabled={goal.current_value <= 0}
        onClick={() => step(-1)}
      >
        <Minus aria-hidden />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label="Плюс один"
        onClick={() => step(1)}
      >
        <Plus aria-hidden />
      </Button>
    </li>
  );
}

function GoalForm({
  goal,
  period,
  start,
  onDone,
}: {
  goal?: Goal;
  period: GoalPeriod;
  start: string;
  onDone: () => void;
}) {
  const save = useSaveGoal(period, start);
  const remove = useDeleteGoal();
  // Deleting asks once more, right on the button.
  const [confirming, setConfirming] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<GoalFormInput, unknown, GoalFormData>({
    resolver: zodResolver(goalFormSchema),
    defaultValues: {
      title: goal?.title ?? "",
      current_value: goal?.current_value ?? 0,
      target_value: goal?.target_value ?? "",
      unit: goal?.unit ?? "",
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-3 rounded-xl border p-3"
      onSubmit={handleSubmit((values) => {
        save.mutate({ id: goal?.id, values });
        onDone();
      })}
    >
      <Field label="Цель" error={errors.title?.message}>
        {(props) => (
          <Input
            {...props}
            {...register("title")}
            autoFocus
            autoComplete="off"
            placeholder="Закрыть 5 проектов"
          />
        )}
      </Field>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Сейчас" error={errors.current_value?.message}>
          {(props) => (
            <Input
              {...props}
              {...register("current_value")}
              inputMode="decimal"
              autoComplete="off"
            />
          )}
        </Field>
        <Field label="Цель" error={errors.target_value?.message}>
          {(props) => (
            <Input
              {...props}
              {...register("target_value")}
              inputMode="decimal"
              autoComplete="off"
              placeholder="5"
            />
          )}
        </Field>
        <Field label="Единица">
          {(props) => (
            <Input
              {...props}
              {...register("unit")}
              autoComplete="off"
              placeholder="проектов"
            />
          )}
        </Field>
      </div>
      <div className="flex gap-2">
        {goal && (
          <Button
            type="button"
            variant="ghost"
            className="h-11 px-3 text-destructive"
            onClick={() => {
              if (!confirming) {
                setConfirming(true);
                return;
              }
              remove.mutate(goal.id);
              onDone();
            }}
          >
            {confirming ? "Точно удалить?" : "Удалить"}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          className="ml-auto h-11 px-3"
          onClick={onDone}
        >
          Отмена
        </Button>
        <Button type="submit" className="h-11 px-4">
          Сохранить
        </Button>
      </div>
    </form>
  );
}
