"use client";

import { ChevronRight, Target } from "lucide-react";
import Link from "next/link";
import { GoalProgress } from "@/components/goals/goals-bar";
import { LoadError } from "@/components/load-error";
import { TaskList } from "@/components/tasks/task-row";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMonth, monthStart } from "@/lib/dates";
import { formatGoalValue, useGoals } from "@/lib/goals/queries";
import { useOverdueTasks, useTaskRange } from "@/lib/tasks/queries";
import { overdueOf, tasksOn, uniqueTasks, viewHref } from "@/lib/tasks/views";
import { useToday } from "@/lib/use-today";

/** How many of today's tasks the home screen shows. */
export const HOME_TASKS = 5;

const linkClass =
  "flex min-h-11 items-center gap-1 text-sm text-brand hover:underline";

/** «Сегодня»: up to five open tasks and how many are overdue. */
export function HomeToday() {
  const now = useToday();
  return now ? (
    <TodayBlock now={now} />
  ) : (
    <Skeleton className="mb-8 h-48 w-full" />
  );
}

function TodayBlock({ now }: { now: string }) {
  const overdueQuery = useOverdueTasks(now);
  const todayQuery = useTaskRange(now, now);

  let body: React.ReactNode;
  if (!overdueQuery.data || !todayQuery.data) {
    body =
      overdueQuery.isError || todayQuery.isError ? (
        <LoadError
          onRetry={() => {
            void overdueQuery.refetch();
            void todayQuery.refetch();
          }}
        />
      ) : (
        <Skeleton className="h-40 w-full" />
      );
  } else {
    const all = uniqueTasks(overdueQuery.data, todayQuery.data);
    const overdue = overdueOf(all, now).length;
    const open = tasksOn(all, now).filter((task) => task.status !== "done");
    const rest = open.length - HOME_TASKS;
    body = (
      <>
        {overdue > 0 && (
          <Link
            href={viewHref("today")}
            className="mb-2 flex min-h-11 items-center justify-between rounded-xl border border-destructive/40 px-3 text-sm text-destructive"
          >
            Просрочено: {overdue}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        )}
        {open.length > 0 ? (
          <TaskList tasks={open.slice(0, HOME_TASKS)} />
        ) : (
          <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            На сегодня всё сделано или ничего не запланировано.
          </p>
        )}
        <Link href={viewHref("today")} className={linkClass}>
          {rest > 0 ? `Ещё ${rest} — все задачи` : "Все задачи"}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </>
    );
  }

  return (
    <section aria-labelledby="home-today" className="mb-8">
      <h2 id="home-today" className="mb-2 text-lg font-medium">
        Сегодня
      </h2>
      {body}
    </section>
  );
}

/** Goals of the current month with progress. */
export function HomeGoals() {
  const now = useToday();
  return now ? (
    <GoalsBlock start={monthStart(now)} />
  ) : (
    <Skeleton className="mb-8 h-24 w-full" />
  );
}

function GoalsBlock({ start }: { start: string }) {
  const { data: goals, isError, refetch } = useGoals("month", start);

  return (
    <section aria-labelledby="home-goals" className="mb-8">
      <h2 id="home-goals" className="mb-2 text-lg font-medium">
        Цели на <span className="lowercase">{formatMonth(start)}</span>
      </h2>
      {!goals ? (
        isError ? (
          <LoadError onRetry={() => void refetch()} />
        ) : (
          <Skeleton className="h-16 w-full" />
        )
      ) : goals.length === 0 ? (
        <Link
          href={viewHref("month")}
          className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed px-3 py-3 text-sm text-muted-foreground"
        >
          <Target className="size-4" aria-hidden />
          Поставь цель месяца в разделе «Задачи → Месяц»
        </Link>
      ) : (
        <ul className="flex flex-col gap-2">
          {goals.map((goal) => (
            <li key={goal.id} className="rounded-xl border px-3 py-2">
              <Link href={viewHref("month")} className="block">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate">{goal.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatGoalValue(goal)}
                  </span>
                </span>
                <span className="mt-1.5 block">
                  <GoalProgress goal={goal} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
