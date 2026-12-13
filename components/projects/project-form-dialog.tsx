"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { checkGithubRepo } from "@/lib/github/actions";
import { useConnectGithub } from "@/lib/github/queries";
import { STATUS_LABELS, type BoardStatus } from "@/lib/projects/labels";
import { useCreateProject, useUpdateProject } from "@/lib/projects/mutations";
import type { Project } from "@/lib/projects/queries";
import type { ProjectFormData } from "@/lib/projects/schemas";
import { ProjectForm, type SetFieldError } from "./project-form";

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
  const connect = useConnectGithub();
  const [checking, setChecking] = useState(false);
  const pending = checking || create.isPending || update.isPending;
  const project = "project" in target ? target.project : undefined;

  const onError = () => {
    toast.error("Не получилось сохранить. Попробуй ещё раз.");
  };

  /**
   * A new or changed repository is checked before saving. Returns the values to
   * save with GitHub's spelling of the name, or null when the form shows an error.
   */
  async function checkRepo(
    values: ProjectFormData,
    setError: SetFieldError,
  ): Promise<ProjectFormData | null> {
    if (!values.github_repo || !githubChanged(values)) return values;
    setChecking(true);
    try {
      const result = await checkGithubRepo({
        repo: values.github_repo,
        branch: values.github_branch,
      });
      if (!result.ok) {
        setError(result.field, result.message);
        return null;
      }
      return { ...values, github_repo: result.repo };
    } catch {
      toast.error("Не получилось проверить репозиторий. Попробуй ещё раз.");
      return null;
    } finally {
      setChecking(false);
    }
  }

  function githubChanged(values: ProjectFormData) {
    return (
      values.github_repo !== (project?.github_repo ?? null) ||
      values.github_branch !== (project?.github_branch ?? null)
    );
  }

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
            onSubmit={async (typed, setError) => {
              // A second Enter while the first save is on its way.
              if (pending) return;
              const values = await checkRepo(typed, setError);
              if (!values) return;
              // Commits, webhook and removal of the old one: after the save, never blocking it.
              const changed = githubChanged(values);
              const afterSave = (id: string) => {
                if (changed) connect.mutate({ id, afterSave: true });
              };
              if ("project" in target) {
                update.mutate(
                  { id: target.project.id, values },
                  {
                    onSuccess: ({ id }) => {
                      onOpenChange(false);
                      afterSave(id);
                    },
                    onError,
                  },
                );
                return;
              }
              create.mutate(
                { status: target.status, values },
                {
                  onSuccess: ({ id }) => {
                    onOpenChange(false);
                    afterSave(id);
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
