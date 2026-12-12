"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { STATUS_LABELS, type BoardStatus } from "@/lib/projects/labels";
import { useCreateProject, useUpdateProject } from "@/lib/projects/mutations";
import type { Project } from "@/lib/projects/queries";
import { ProjectForm } from "./project-form";

type ProjectFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
} & ({ project: Project } | { status: BoardStatus });

/** Full screen on a phone, so the save button stays above the keyboard. */
export function ProjectFormDialog({
  open,
  onOpenChange,
  ...target
}: ProjectFormDialogProps) {
  const formId = useId();
  const router = useRouter();
  const create = useCreateProject();
  const update = useUpdateProject();
  const pending = create.isPending || update.isPending;
  const project = "project" in target ? target.project : undefined;

  const onError = () => {
    toast.error("Не получилось сохранить. Попробуй ещё раз.");
  };

  return (
    <Dialog
      open={open}
      // Closing in the middle of saving would hide an error.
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
              {project ? "Проект" : "Новый проект"}
            </DialogTitle>
            <DialogDescription className="mt-1 truncate text-xs">
              {"status" in target
                ? `Попадёт в «${STATUS_LABELS[target.status]}»`
                : project?.title}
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
          <ProjectForm
            id={formId}
            project={project}
            onSubmit={(values) => {
              // A second Enter while the first save is on its way.
              if (pending) return;
              if ("project" in target) {
                update.mutate(
                  { id: target.project.id, values },
                  { onSuccess: () => onOpenChange(false), onError },
                );
                return;
              }
              create.mutate(
                { status: target.status, values },
                {
                  onSuccess: ({ id }) => {
                    onOpenChange(false);
                    toast.success("Проект добавлен", {
                      action: {
                        label: "Открыть",
                        onClick: () => router.push(`/projects/${id}`),
                      },
                    });
                  },
                  onError,
                },
              );
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
