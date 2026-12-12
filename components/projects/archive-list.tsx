"use client";

import { Archive, ArchiveRestore, Trash2 } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { LoadError } from "@/components/load-error";
import { Button } from "@/components/ui/button";
import { useMoveProject } from "@/lib/projects/mutations";
import {
  getColumn,
  NO_STATS,
  useProjects,
  useProjectStats,
  type Project,
} from "@/lib/projects/queries";
import { DeleteDialog } from "./delete-dialog";
import { ProjectCard } from "./project-card";
import { ProjectsSkeleton } from "./projects-skeleton";

export function ArchiveList() {
  const { data: projects, isError, refetch } = useProjects();
  const { data: stats } = useProjectStats();
  const { restore } = useMoveProject();
  const [toDelete, setToDelete] = useState<Project | null>(null);

  if (!projects) {
    return isError ? (
      <LoadError onRetry={() => void refetch()} />
    ) : (
      <ProjectsSkeleton />
    );
  }

  const archived = getColumn(projects, "archived");
  if (archived.length === 0) {
    return (
      <EmptyState
        icon={Archive}
        title="Архив пуст"
        hint="Чтобы убрать проект с доски, открой его меню и выбери «В архив»."
      />
    );
  }

  return (
    <>
      <ul className="grid gap-3 md:grid-cols-2">
        {archived.map((project) => (
          <li key={project.id}>
            <ProjectCard
              project={project}
              stats={stats?.[project.id] ?? NO_STATS}
              action={
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    aria-label={`Вернуть: ${project.title}`}
                    onClick={() => void restore(project.id)}
                  >
                    <ArchiveRestore className="size-5" aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    aria-label={`Удалить: ${project.title}`}
                    onClick={() => setToDelete(project)}
                  >
                    <Trash2 className="size-5" aria-hidden />
                  </Button>
                </>
              }
            />
          </li>
        ))}
      </ul>
      {toDelete && (
        <DeleteDialog
          project={toDelete}
          open
          onOpenChange={(open) => !open && setToDelete(null)}
        />
      )}
    </>
  );
}
