"use client";

import {
  CalendarClock,
  Check,
  EllipsisVertical,
  ListChecks,
  Pencil,
  Repeat,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDay, isPastDay, shortTime } from "@/lib/dates";
import { COLOR_CLASSES } from "@/lib/projects/labels";
import { useProjects } from "@/lib/projects/queries";
import { parseColor } from "@/lib/projects/schemas";
import { useToggleTask } from "@/lib/tasks/mutations";
import type { Task } from "@/lib/tasks/queries";
import { parseChecklist } from "@/lib/tasks/schemas";
import { cn } from "@/lib/utils";
import { useTaskActions } from "./task-actions";
import { SWIPE_DISTANCE, useSwipe } from "./use-swipe";

type TaskRowProps = {
  task: Task;
  /** Show the date: overdue, inbox and project lists. */
  showDate?: boolean;
  /** Hide the project: the project's own tab. */
  hideProject?: boolean;
  /** From useDraggable in Неделя. */
  drag?: {
    ref: (element: HTMLElement | null) => void;
    listeners: Record<string, unknown> | undefined;
    dragging: boolean;
  };
};

const itemClass = "min-h-11 px-3 text-base";

export function TaskRow({ task, showDate, hideProject, drag }: TaskRowProps) {
  const toggle = useToggleTask();
  const actions = useTaskActions();
  const { data: projects } = useProjects();
  const { offset, handlers } = useSwipe({
    onRight: () => toggle(task),
    onLeft: () => actions.move(task),
  });

  const done = task.status === "done";
  const project =
    !hideProject && task.project_id
      ? projects?.find(({ id }) => id === task.project_id)
      : undefined;
  const color = project ? parseColor(project.color) : null;
  const checklist = parseChecklist(task.checklist);
  const checked = checklist.filter((item) => item.done).length;
  // Past occurrences of a series keep the icon too.
  const repeats = task.series_id !== null;
  const late = !done && task.due_date !== null && isPastDay(task.due_date);

  return (
    <li
      ref={drag?.ref}
      {...drag?.listeners}
      className={cn(
        "relative overflow-hidden bg-background",
        drag?.dragging && "opacity-40",
      )}
      data-testid="task-row"
      data-task-title={task.title}
    >
      {/* What the swipe will do, revealed under the row. */}
      {offset !== 0 && (
        <div
          aria-hidden
          className={cn(
            "absolute inset-0 flex items-center px-4 text-sm font-medium",
            offset > 0
              ? "justify-start bg-brand text-background"
              : "justify-end bg-muted text-foreground",
          )}
        >
          {offset > 0 ? (
            <>
              <Check className="mr-2 size-5" />
              {done ? "Вернуть" : "Готово"}
            </>
          ) : (
            <>
              Перенести
              <CalendarClock className="ml-2 size-5" />
            </>
          )}
        </div>
      )}
      <div
        className={cn(
          "relative flex min-h-14 touch-pan-y items-center gap-1 bg-background pr-1",
          offset === 0 && "transition-transform",
          Math.abs(offset) >= SWIPE_DISTANCE && "opacity-90",
        )}
        style={{ transform: offset ? `translateX(${offset}px)` : undefined }}
        {...handlers}
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`Готово: ${task.title}`}
          onClick={() => toggle(task)}
          className="flex size-11 shrink-0 items-center justify-center"
        >
          <span
            className={cn(
              "flex size-5 items-center justify-center rounded-full border-2",
              done
                ? "border-brand bg-brand text-background"
                : task.priority === 1
                  ? "border-foreground"
                  : "border-muted-foreground",
            )}
          >
            {done && <Check className="size-3.5" strokeWidth={3} />}
          </span>
        </button>

        <button
          type="button"
          onClick={() => actions.edit(task)}
          className="min-w-0 flex-1 py-2 text-left"
        >
          <span
            className={cn(
              "block break-words",
              done && "text-muted-foreground line-through",
            )}
          >
            {task.title}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            {showDate && task.due_date && (
              <span className={cn(late && "text-destructive")}>
                {formatDay(task.due_date)}
              </span>
            )}
            {task.due_time && <span>{shortTime(task.due_time)}</span>}
            {task.priority < 4 && (
              <span className={cn(task.priority === 1 && "font-semibold")}>
                P{task.priority}
              </span>
            )}
            {project && (
              <span className="flex min-w-0 items-center gap-1">
                <span
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    color ? COLOR_CLASSES[color] : "bg-muted-foreground",
                  )}
                  aria-hidden
                />
                <span className="truncate">{project.title}</span>
              </span>
            )}
            {checklist.length > 0 && (
              <span className="flex items-center gap-0.5">
                <ListChecks className="size-3.5" aria-hidden />
                {checked}/{checklist.length}
              </span>
            )}
            {repeats && (
              <Repeat className="size-3.5" aria-label="Повторяется" />
            )}
          </span>
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="size-11 shrink-0"
                aria-label={`Действия: ${task.title}`}
              />
            }
          >
            <EllipsisVertical aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem
              className={itemClass}
              onClick={() => actions.edit(task)}
            >
              <Pencil aria-hidden />
              Изменить
            </DropdownMenuItem>
            <DropdownMenuItem
              className={itemClass}
              onClick={() => actions.move(task)}
            >
              <CalendarClock aria-hidden />
              Перенести
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              className={itemClass}
              onClick={() => actions.remove(task)}
            >
              <Trash2 aria-hidden />
              Удалить
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}

/** A bordered list of rows. */
export function TaskList({
  tasks,
  ...rowProps
}: { tasks: readonly Task[] } & Omit<TaskRowProps, "task">) {
  return (
    <ul className="divide-y overflow-hidden rounded-xl border">
      {tasks.map((task) => (
        <TaskRow key={task.id} task={task} {...rowProps} />
      ))}
    </ul>
  );
}
