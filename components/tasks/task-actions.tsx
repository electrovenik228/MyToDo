"use client";

import dynamic from "next/dynamic";
import { createContext, useContext, useMemo, useState } from "react";
import { useDeleteTask, type EditScope } from "@/lib/tasks/mutations";
import { activeRecurrence, type Task } from "@/lib/tasks/queries";
import type { TaskFormData } from "@/lib/tasks/schemas";
import { MoveSheet } from "./move-sheet";
import { ConfirmDeleteDialog, ScopeDialog } from "./scope-dialog";

const TaskFormDialog = dynamic(
  () => import("./task-form-dialog").then((module) => module.TaskFormDialog),
  { ssr: false },
);

type Actions = {
  edit: (task: Task) => void;
  /** The full form for a new task, filled with what quick add understood. */
  create: (values: Partial<TaskFormData>) => void;
  move: (task: Task) => void;
  remove: (task: Task) => void;
};

const ActionsContext = createContext<Actions | null>(null);

export function useTaskActions(): Actions {
  const actions = useContext(ActionsContext);
  if (!actions) throw new Error("useTaskActions outside TaskActionsProvider");
  return actions;
}

type FormState =
  | { mode: "edit"; task: Task }
  | { mode: "create"; values: Partial<TaskFormData> }
  | null;

/** The form, the move sheet and delete dialogs, shared by every task list below. */
export function TaskActionsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [form, setForm] = useState<FormState>(null);
  const [moving, setMoving] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const deleteTask = useDeleteTask();

  const actions = useMemo<Actions>(
    () => ({
      edit: (task) => setForm({ mode: "edit", task }),
      create: (values) => setForm({ mode: "create", values }),
      move: setMoving,
      remove: setDeleting,
    }),
    [],
  );

  const confirmDelete = (editScope: EditScope) => {
    if (deleting) deleteTask.mutate({ task: deleting, editScope });
    setDeleting(null);
    setForm(null);
  };

  return (
    <ActionsContext.Provider value={actions}>
      {children}
      {form && (
        <TaskFormDialog
          open
          onOpenChange={(open) => !open && setForm(null)}
          {...(form.mode === "edit"
            ? { task: form.task, onDelete: () => setDeleting(form.task) }
            : { initial: form.values })}
        />
      )}
      <MoveSheet task={moving} onClose={() => setMoving(null)} />
      {deleting && activeRecurrence(deleting) ? (
        <ScopeDialog
          open
          title="Удалить повторяющуюся задачу?"
          description="«Только эту» — серия продолжится со следующего раза."
          destructive
          onChoose={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      ) : (
        <ConfirmDeleteDialog
          task={deleting}
          onConfirm={() => confirmDelete("one")}
          onCancel={() => setDeleting(null)}
        />
      )}
    </ActionsContext.Provider>
  );
}
