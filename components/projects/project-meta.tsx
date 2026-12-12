import { CalendarClock, Flag } from "lucide-react";
import { formatDay, isPastDay } from "@/lib/dates";
import { PRIORITY_LABELS } from "@/lib/projects/labels";
import type { Project, ProjectStats } from "@/lib/projects/queries";
import { cn } from "@/lib/utils";

export function Deadline({ project }: { project: Project }) {
  if (!project.deadline) return null;
  // A finished project cannot be late.
  const overdue =
    project.status !== "done" &&
    project.status !== "archived" &&
    isPastDay(project.deadline);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1",
        overdue && "font-medium text-destructive",
      )}
    >
      <CalendarClock className="size-4" aria-hidden />
      <span className="sr-only">
        {overdue ? "Дедлайн просрочен:" : "Дедлайн:"}
      </span>
      {formatDay(project.deadline)}
    </span>
  );
}

export function Priority({ project }: { project: Project }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1",
        project.priority === "high" && "font-medium text-foreground",
      )}
    >
      <Flag
        className={cn("size-4", project.priority === "high" && "fill-current")}
        aria-hidden
      />
      <span className="sr-only">Приоритет:</span>
      {PRIORITY_LABELS[project.priority]}
    </span>
  );
}

export function TaskProgress({ stats }: { stats: ProjectStats }) {
  const { tasksDone, tasksTotal } = stats;
  if (tasksTotal === 0) return null;
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <div
        role="progressbar"
        aria-label="Задачи"
        aria-valuemin={0}
        aria-valuemax={tasksTotal}
        aria-valuenow={tasksDone}
        aria-valuetext={`Выполнено ${tasksDone} из ${tasksTotal}`}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-brand"
          style={{ width: `${(tasksDone / tasksTotal) * 100}%` }}
        />
      </div>
      <span aria-hidden>
        {tasksDone}/{tasksTotal}
      </span>
    </div>
  );
}

export function Tags({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1">
      {tags.map((tag) => (
        <li
          key={tag}
          className="max-w-full truncate rounded-md bg-secondary px-1.5 py-0.5 text-xs text-secondary-foreground"
        >
          {tag}
        </li>
      ))}
    </ul>
  );
}
