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
import { useDeleteProject } from "@/lib/projects/mutations";
import type { Project } from "@/lib/projects/queries";

type DeleteDialogProps = {
  project: Project;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete?: () => void;
};

export function DeleteDialog({
  project,
  open,
  onOpenChange,
  onDelete,
}: DeleteDialogProps) {
  const { mutate } = useDeleteProject();
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Удалить «{project.title}»?</AlertDialogTitle>
          <AlertDialogDescription>
            Вернуть проект и его историю будет нельзя. Задачи и операции
            останутся, но уже без проекта.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 px-4">Отмена</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            className="h-11 px-4"
            onClick={() => {
              mutate(project.id);
              onOpenChange(false);
              onDelete?.();
            }}
          >
            Удалить
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
