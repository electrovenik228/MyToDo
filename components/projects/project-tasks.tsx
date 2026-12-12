"use client";

import { Circle, CircleCheck, CircleDot, ListTodo } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { LoadError } from "@/components/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import type { Enums } from "@/lib/database.types";
import { formatDay, isPastDay } from "@/lib/dates";
import { useProjectTasks, type ProjectStats } from "@/lib/projects/queries";
import { cn } from "@/lib/utils";
import { TaskProgress } from "./project-meta";

const TASK_STATUS: Record<
  Enums<"task_status">,
  { label: string; icon: typeof Circle }
> = {
  todo: { label: "К выполнению", icon: Circle },
  in_progress: { label: "В работе", icon: CircleDot },
  done: { label: "Готово", icon: CircleCheck },
};

/** Read-only until the tasks module (stage 5). */
export function ProjectTasks({
  projectId,
  stats,
}: {
  projectId: string;
  stats: ProjectStats;
}) {
  const { data: tasks, isError, refetch } = useProjectTasks(projectId);
  if (!tasks) {
    return isError ? (
      <LoadError onRetry={() => void refetch()} />
    ) : (
      <Skeleton className="h-32 w-full" />
    );
  }
  if (tasks.length === 0) {
    return (
      <EmptyState
        icon={ListTodo}
        title="Задач пока нет"
        hint="Добавлять задачи к проекту можно будет в разделе «Задачи»."
      />
    );
  }
  return (
    <>
      <p className="mb-2">
        Выполнено {stats.tasksDone} из {stats.tasksTotal}
      </p>
      <TaskProgress stats={stats} />
      <ul className="mt-4 divide-y rounded-xl border">
        {tasks.map(({ id, title, status, due_date }) => {
          const { label, icon: Icon } = TASK_STATUS[status];
          const done = status === "done";
          return (
            <li key={id} className="flex min-h-11 items-center gap-3 px-3 py-2">
              <Icon
                className={cn(
                  "size-5 shrink-0 text-muted-foreground",
                  done && "text-brand",
                )}
                aria-label={label}
              />
              <span
                className={cn(
                  "min-w-0 flex-1 break-words",
                  done && "text-muted-foreground line-through",
                )}
              >
                {title}
              </span>
              {due_date && (
                <span
                  className={cn(
                    "shrink-0 text-sm text-muted-foreground",
                    !done && isPastDay(due_date) && "text-destructive",
                  )}
                >
                  {formatDay(due_date)}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
