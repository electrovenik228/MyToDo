"use client";

import { Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { shortTime, timeOf } from "@/lib/dates";
import {
  sameRule,
  useCreateTask,
  useUpdateTask,
  type EditScope,
} from "@/lib/tasks/mutations";
import { activeRecurrence, type Task } from "@/lib/tasks/queries";
import { describeRecurrence } from "@/lib/tasks/recurrence";
import { parseChecklist, type TaskFormData } from "@/lib/tasks/schemas";
import { ScopeDialog } from "./scope-dialog";
import { TaskForm } from "./task-form";

type TaskFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
} & ({ task: Task; onDelete: () => void } | { initial: Partial<TaskFormData> });

/** What every occurrence of a series shares. The date and status are per occurrence. */
function seriesKey(values: {
  title: string;
  notes: string | null;
  project_id: string | null;
  due_time: string | null;
  duration_min: number | null;
  priority: number;
  checklist: { text: string }[];
  remind_time: string | null;
}) {
  return JSON.stringify([
    values.title,
    values.notes || null,
    values.project_id,
    values.due_time ? shortTime(values.due_time) : null,
    values.duration_min,
    values.priority,
    values.checklist.map((item) => item.text),
    values.remind_time,
  ]);
}

/** Asks «только эту / все следующие» only when something shared has changed. */
function needsScope(task: Task, values: TaskFormData): boolean {
  const rule = activeRecurrence(task);
  if (!rule || !values.recurrence || !sameRule(rule, values.recurrence)) {
    return false;
  }
  return (
    seriesKey({
      ...task,
      checklist: parseChecklist(task.checklist),
      remind_time: task.remind_at ? timeOf(task.remind_at) : null,
    }) !== seriesKey(values)
  );
}

/** Full screen on a phone, so the save button stays above the keyboard. */
export function TaskFormDialog({
  open,
  onOpenChange,
  ...target
}: TaskFormDialogProps) {
  const formId = useId();
  const create = useCreateTask();
  const update = useUpdateTask();
  const [asking, setAsking] = useState<TaskFormData | null>(null);
  const pending = create.isPending || update.isPending;
  const task = "task" in target ? target.task : undefined;
  const rule = task ? activeRecurrence(task) : null;

  function save(values: TaskFormData, editScope: EditScope) {
    if (task) {
      update.mutate(
        { task, values, editScope },
        { onSuccess: () => onOpenChange(false) },
      );
    } else {
      create.mutate(values, { onSuccess: () => onOpenChange(false) });
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next || !pending) && onOpenChange(next)}
    >
      <DialogContent
        showCloseButton={false}
        className="inset-0 flex max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 pt-[env(safe-area-inset-top)] sm:max-w-none md:inset-auto md:top-1/2 md:left-1/2 md:max-h-[90dvh] md:max-w-lg md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl"
      >
        <header className="flex items-center gap-2 border-b px-2 py-2">
          <DialogClose
            disabled={pending}
            render={<Button variant="ghost" className="h-11 px-3" />}
          >
            Отмена
          </DialogClose>
          <div className="min-w-0 flex-1 text-center">
            <DialogTitle className="truncate">
              {task ? "Задача" : "Новая задача"}
            </DialogTitle>
            <DialogDescription className="mt-1 truncate text-xs">
              {rule ? describeRecurrence(rule) : task ? task.title : " "}
            </DialogDescription>
          </div>
          <Button
            type="submit"
            form={formId}
            disabled={pending}
            className="h-11 px-3"
          >
            {pending ? "Сохраняю…" : "Сохранить"}
          </Button>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <TaskForm
            id={formId}
            task={task}
            initial={"initial" in target ? target.initial : undefined}
            onSubmit={(values) => {
              if (pending) return;
              if (task && needsScope(task, values)) {
                setAsking(values);
                return;
              }
              // A changed rule always applies to the series.
              save(values, "series");
            }}
          />
          {"onDelete" in target && (
            <Button
              type="button"
              variant="ghost"
              className="mt-6 h-11 w-full text-destructive"
              onClick={target.onDelete}
            >
              <Trash2 aria-hidden />
              Удалить задачу
            </Button>
          )}
        </div>
        <ScopeDialog
          open={asking !== null}
          title="Изменить повторяющуюся задачу?"
          description="«Только эту» не тронет следующие повторы."
          onChoose={(editScope) => {
            if (asking) save(asking, editScope);
            setAsking(null);
          }}
          onCancel={() => setAsking(null)}
        />
      </DialogContent>
    </Dialog>
  );
}
