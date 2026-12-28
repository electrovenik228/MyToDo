"use client";

import {
  CalendarDays,
  Clock,
  Flag,
  FolderKanban,
  Inbox,
  TriangleAlert,
} from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addDays, formatDayShort, today } from "@/lib/dates";
import { parseQuickAdd, type QuickAddResult } from "@/lib/parse-quick-add";
import { useProjects } from "@/lib/projects/queries";
import { useCreateTask } from "@/lib/tasks/mutations";
import type { TaskFormData } from "@/lib/tasks/schemas";
import { cn } from "@/lib/utils";
import { useTaskActions } from "./task-actions";

type QuickAddProps = {
  /** Used when the line names no #project: the project's own tab. */
  defaultProject?: { id: string; title: string };
  autoFocus?: boolean;
  onAdded?: () => void;
  className?: string;
};

const EMPTY: QuickAddResult = {
  title: "",
  dueDate: null,
  dueTime: null,
  priority: null,
  project: null,
  unknownProject: null,
};

function dayLabel(day: string): string {
  const now = today();
  if (day === now) return "Сегодня";
  if (day === addDays(now, 1)) return "Завтра";
  return formatDayShort(day);
}

function toValues(
  parsed: QuickAddResult,
  defaultProjectId: string | null,
): TaskFormData {
  return {
    title: parsed.title,
    notes: "",
    project_id: parsed.project?.id ?? defaultProjectId,
    due_date: parsed.dueDate,
    due_time: parsed.dueTime,
    duration_min: null,
    priority: parsed.priority ?? 4,
    status: "todo",
    checklist: [],
    remind_time: null,
    recurrence: null,
  };
}

/** One line: «Созвон завтра 14:00 #site !1». What was understood shows below. */
export function QuickAdd({
  defaultProject,
  autoFocus,
  onAdded,
  className,
}: QuickAddProps) {
  const [text, setText] = useState("");
  const [error, setError] = useState(false);
  const previewId = useId();
  const { data: allProjects } = useProjects();
  const create = useCreateTask();
  const actions = useTaskActions();

  const projects = (allProjects ?? []).filter(
    (project) => project.status !== "archived",
  );
  // An empty line reads no clock: the sheet may render before anyone types.
  const parsed = text.trim() ? parseQuickAdd(text, { projects }) : EMPTY;
  const project =
    parsed.project ??
    (defaultProject && !parsed.unknownProject ? defaultProject : null);
  const values = toValues(parsed, project?.id ?? null);

  function submit() {
    if (!parsed.title) {
      setError(true);
      return;
    }
    create.mutate(values, {
      onSuccess: () => {
        setText("");
        onAdded?.();
      },
    });
  }

  return (
    <form
      className={cn("flex flex-col gap-2", className)}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex gap-2">
        <Input
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setError(false);
          }}
          // The keyboard on a phone opens at once.
          autoFocus={autoFocus}
          enterKeyHint="done"
          autoComplete="off"
          placeholder="Созвон завтра 14:00 #проект !1"
          aria-label="Новая задача"
          aria-describedby={previewId}
          aria-invalid={error}
          className="h-11 flex-1 text-base"
        />
        <Button type="submit" className="h-11 px-4" disabled={create.isPending}>
          Добавить
        </Button>
      </div>

      <div
        id={previewId}
        aria-live="polite"
        data-testid="quick-add-preview"
        className="flex min-h-6 flex-wrap items-center gap-1.5 text-xs"
      >
        {error ? (
          <span className="text-destructive">Нужно название задачи</span>
        ) : text.trim() ? (
          <>
            {values.due_date ? (
              <Chip icon={CalendarDays}>{dayLabel(values.due_date)}</Chip>
            ) : (
              <Chip icon={Inbox}>Входящие</Chip>
            )}
            {values.due_time && <Chip icon={Clock}>{values.due_time}</Chip>}
            {project && <Chip icon={FolderKanban}>{project.title}</Chip>}
            {parsed.priority && <Chip icon={Flag}>P{parsed.priority}</Chip>}
            {parsed.unknownProject && (
              <span className="flex items-center gap-1 text-muted-foreground">
                <TriangleAlert className="size-3.5" aria-hidden />
                Проекта «{parsed.unknownProject}» нет
              </span>
            )}
          </>
        ) : (
          <span className="text-muted-foreground">
            Дата, время, #проект и !1…!4 — прямо в строке
          </span>
        )}
        <Button
          type="button"
          variant="link"
          className="ml-auto h-6 px-0 text-xs"
          onClick={() => {
            actions.create(values);
            setText("");
          }}
        >
          Подробнее
        </Button>
      </div>
    </form>
  );
}

function Chip({
  icon: Icon,
  children,
}: {
  icon: typeof Clock;
  children: React.ReactNode;
}) {
  return (
    <span className="flex items-center gap-1 rounded-md bg-secondary px-1.5 py-0.5 text-secondary-foreground">
      <Icon className="size-3.5" aria-hidden />
      {children}
    </span>
  );
}
