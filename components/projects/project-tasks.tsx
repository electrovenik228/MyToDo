"use client";

import { ListTodo } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { LoadError } from "@/components/load-error";
import { QuickAdd } from "@/components/tasks/quick-add";
import { TaskList } from "@/components/tasks/task-row";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProjectStats } from "@/lib/projects/queries";
import { useProjectTaskList, type Task } from "@/lib/tasks/queries";
import { compareTasks } from "@/lib/tasks/views";
import { TaskProgress } from "./project-meta";

/** Open first: dated by date, then the inbox; done at the bottom, newest first. */
function sortProjectTasks(tasks: readonly Task[]): Task[] {
  const open = tasks
    .filter((task) => task.status !== "done")
    .sort((a, b) => {
      if (a.due_date !== b.due_date) {
        if (a.due_date === null) return 1;
        if (b.due_date === null) return -1;
        return a.due_date < b.due_date ? -1 : 1;
      }
      return compareTasks(a, b);
    });
  const done = tasks
    .filter((task) => task.status === "done")
    .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  return [...open, ...done];
}

/**
 * All tasks of the project and quick add with the project filled in. Progress
 * counts one-off tasks only: recurring ones are listed with a repeat icon.
 */
export function ProjectTasks({
  project,
  stats,
}: {
  project: { id: string; title: string };
  stats: ProjectStats;
}) {
  const { data, isError, refetch } = useProjectTaskList(project.id);

  return (
    <>
      <QuickAdd defaultProject={project} className="mb-4" />
      {!data ? (
        isError ? (
          <LoadError onRetry={() => void refetch()} />
        ) : (
          <Skeleton className="h-32 w-full" />
        )
      ) : data.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title="Задач пока нет"
          hint="Напиши задачу в строке выше: проект подставится сам."
        />
      ) : (
        <>
          {stats.tasksTotal > 0 && (
            <>
              <p className="mb-2">
                Выполнено {stats.tasksDone} из {stats.tasksTotal}
              </p>
              <TaskProgress stats={stats} />
            </>
          )}
          <div className="mt-4">
            <TaskList
              // Rows of other projects can stay in the cache after a change.
              tasks={sortProjectTasks(
                data.filter((task) => task.project_id === project.id),
              )}
              showDate
              hideProject
            />
          </div>
        </>
      )}
    </>
  );
}
