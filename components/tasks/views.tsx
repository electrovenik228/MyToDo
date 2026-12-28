"use client";

import { CalendarCheck, CalendarClock, Inbox } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { LoadError } from "@/components/load-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDayShort } from "@/lib/dates";
import { useMoveTasks } from "@/lib/tasks/mutations";
import {
  useInboxTasks,
  useOverdueTasks,
  useTaskRange,
} from "@/lib/tasks/queries";
import { overdueOf, tasksOn, uniqueTasks } from "@/lib/tasks/views";
import { useToday } from "@/lib/use-today";
import { TaskList } from "./task-row";

export function ListSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  );
}

/** Сегодня: overdue on top, then today, done ones at the bottom. */
export function TodayView() {
  const now = useToday();
  return now ? <TodayLists now={now} /> : <ListSkeleton />;
}

function TodayLists({ now }: { now: string }) {
  const overdueQuery = useOverdueTasks(now);
  const todayQuery = useTaskRange(now, now);
  const { moveAllToToday, isPending } = useMoveTasks();

  if (!overdueQuery.data || !todayQuery.data) {
    return overdueQuery.isError || todayQuery.isError ? (
      <LoadError
        onRetry={() => {
          void overdueQuery.refetch();
          void todayQuery.refetch();
        }}
      />
    ) : (
      <ListSkeleton />
    );
  }

  const all = uniqueTasks(overdueQuery.data, todayQuery.data);
  const overdue = overdueOf(all, now);
  const todays = tasksOn(all, now);

  return (
    <div className="flex flex-col gap-6">
      {overdue.length > 0 && (
        <section aria-labelledby="overdue-title">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 id="overdue-title" className="font-medium text-destructive">
              Просрочено · {overdue.length}
            </h2>
            <Button
              variant="outline"
              className="h-11 px-3"
              disabled={isPending}
              onClick={() => moveAllToToday(overdue)}
            >
              <CalendarClock aria-hidden />
              Всё на сегодня
            </Button>
          </div>
          <TaskList tasks={overdue} showDate />
        </section>
      )}
      <section aria-labelledby="today-title">
        <h2 id="today-title" className="mb-2 font-medium">
          Сегодня · {formatDayShort(now)}
        </h2>
        {todays.length > 0 ? (
          <TaskList tasks={todays} />
        ) : (
          <EmptyState
            icon={CalendarCheck}
            title="На сегодня ничего"
            hint="Добавь задачу кнопкой «+»: «Позвонить маме в 19»."
          />
        )}
      </section>
    </div>
  );
}

/** Входящие: open tasks without a date. */
export function InboxView() {
  const { data, isError, refetch } = useInboxTasks();
  if (!data) {
    return isError ? (
      <LoadError onRetry={() => void refetch()} />
    ) : (
      <ListSkeleton />
    );
  }
  const tasks = data.filter(
    (task) => task.due_date === null && task.status !== "done",
  );
  if (tasks.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title="Входящие пусты"
        hint="Сюда попадают задачи без даты. Добавь через «+» без слов вроде «завтра»."
      />
    );
  }
  return <TaskList tasks={tasks} />;
}
