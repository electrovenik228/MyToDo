"use client";

import { Archive, EllipsisVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BOARD_STATUSES, STATUS_LABELS } from "@/lib/projects/labels";
import { useMoveProject } from "@/lib/projects/mutations";
import type { Project } from "@/lib/projects/queries";

const itemClass = "min-h-11 px-3 text-base";

export function MoveMenu({ project }: { project: Project }) {
  const { moveToTop, archive } = useMoveProject();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={`Действия: ${project.title}`}
          />
        }
      >
        <EllipsisVertical aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-3 py-2">
            Переместить в…
          </DropdownMenuLabel>
          {BOARD_STATUSES.filter((status) => status !== project.status).map(
            (status) => (
              <DropdownMenuItem
                key={status}
                className={itemClass}
                onClick={() => moveToTop(project.id, status)}
              >
                {STATUS_LABELS[status]}
              </DropdownMenuItem>
            ),
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className={itemClass}
          onClick={() => archive(project.id)}
        >
          <Archive aria-hidden />В архив
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
