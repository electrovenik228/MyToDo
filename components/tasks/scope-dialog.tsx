"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { EditScope } from "@/lib/tasks/mutations";
import type { Task } from "@/lib/tasks/queries";

type ScopeDialogProps = {
  open: boolean;
  title: string;
  description: string;
  destructive?: boolean;
  onChoose: (scope: EditScope) => void;
  onCancel: () => void;
};

/** «Только эту / Все следующие» for a recurring task. */
export function ScopeDialog({
  open,
  title,
  description,
  destructive,
  onChoose,
  onCancel,
}: ScopeDialogProps) {
  const variant = destructive ? "destructive" : "default";
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            variant={variant}
            className="h-11 w-full"
            onClick={() => onChoose("one")}
          >
            Только эту
          </Button>
          <Button
            variant={destructive ? "destructive" : "outline"}
            className="h-11 w-full"
            onClick={() => onChoose("series")}
          >
            Все следующие
          </Button>
          <AlertDialogCancel className="h-11 w-full">Отмена</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ConfirmDeleteDialog({
  task,
  onConfirm,
  onCancel,
}: {
  task: Task | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <AlertDialog
      open={task !== null}
      onOpenChange={(next) => !next && onCancel()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Удалить «{task?.title}»?</AlertDialogTitle>
          <AlertDialogDescription>
            Вернуть задачу будет нельзя.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 px-4">Отмена</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            className="h-11 px-4"
            onClick={onConfirm}
          >
            Удалить
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
