"use client";

import { FolderKanban, SearchX } from "lucide-react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { LoadError } from "@/components/load-error";
import { Button } from "@/components/ui/button";
import {
  matchesFilters,
  parseFilters,
  parseTab,
  withFilters,
  type ProjectFilters,
} from "@/lib/projects/filters";
import {
  BOARD_STATUSES,
  STATUS_LABELS,
  type BoardStatus,
} from "@/lib/projects/labels";
import {
  useProjects,
  useProjectStats,
  type Project,
} from "@/lib/projects/queries";
import { DESKTOP_QUERY, useMediaQuery } from "@/lib/use-media-query";
import { cn } from "@/lib/utils";
import { BoardColumns } from "./board-columns";
import { BoardFilters } from "./board-filters";
import { ProjectsSkeleton } from "./projects-skeleton";

const ProjectFormDialog = dynamic(
  () =>
    import("./project-form-dialog").then((module) => module.ProjectFormDialog),
  { ssr: false },
);

/** Filters live in the URL and survive a reload; they add no history entries. */
function replaceQuery(params: URLSearchParams) {
  const query = params.toString();
  window.history.replaceState(
    null,
    "",
    query ? `?${query}` : window.location.pathname,
  );
}

export function Board() {
  const searchParams = useSearchParams();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const { data: projects, isError, refetch } = useProjects();
  const { data: stats } = useProjectStats();
  const [newStatus, setNewStatus] = useState<BoardStatus | null>(null);

  if (!projects) {
    return isError ? (
      <LoadError onRetry={() => void refetch()} />
    ) : (
      <ProjectsSkeleton />
    );
  }

  const filters = parseFilters(searchParams);
  const tab = parseTab(searchParams);
  const onBoard = projects.filter(({ status }) => status !== "archived");
  const isVisible = (project: Project) => matchesFilters(project, filters);

  const setFilters = (next: ProjectFilters) =>
    // Read now: the hook's value may be one keystroke behind.
    replaceQuery(withFilters(window.location.search, next));
  const setTab = (status: BoardStatus) => {
    const params = new URLSearchParams(window.location.search);
    params.set("status", status);
    replaceQuery(params);
  };

  return (
    <>
      <BoardFilters
        filters={filters}
        tags={[...new Set(onBoard.flatMap(({ tags }) => tags))]}
        onChange={setFilters}
      />
      {!isDesktop && (
        <StatusTabs
          value={tab}
          onChange={setTab}
          count={(status) =>
            onBoard.filter(
              (project) => project.status === status && isVisible(project),
            ).length
          }
        />
      )}
      {isDesktop && onBoard.length === 0 && (
        <div className="mb-4">
          <EmptyState
            icon={FolderKanban}
            title="Проектов пока нет"
            hint="Начни с идеи: хватит одного названия."
          >
            <Button className="h-11 px-4" onClick={() => setNewStatus("idea")}>
              Добавить проект
            </Button>
          </EmptyState>
        </div>
      )}
      <BoardColumns
        projects={onBoard}
        stats={stats}
        statuses={isDesktop ? BOARD_STATUSES : [tab]}
        isVisible={isVisible}
        renderEmpty={(status) => {
          const isFiltered = onBoard.some(
            (project) => project.status === status,
          );
          if (isDesktop) {
            return (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                {isFiltered ? "Ничего не нашлось" : "Пусто"}
              </p>
            );
          }
          return isFiltered ? (
            <EmptyState
              icon={SearchX}
              title="Ничего не нашлось"
              hint="Измени поиск или сбрось фильтры."
            />
          ) : (
            <EmptyState
              icon={FolderKanban}
              title="Здесь пока пусто"
              hint="Добавь проект или перемести его сюда из другой вкладки."
            >
              <Button
                className="h-11 px-4"
                onClick={() => setNewStatus(status)}
              >
                Добавить проект
              </Button>
            </EmptyState>
          );
        }}
      />
      {newStatus && (
        <ProjectFormDialog
          open
          onOpenChange={(open) => !open && setNewStatus(null)}
          status={newStatus}
        />
      )}
    </>
  );
}

function StatusTabs({
  value,
  onChange,
  count,
}: {
  value: BoardStatus;
  onChange: (status: BoardStatus) => void;
  count: (status: BoardStatus) => number;
}) {
  const activeRef = useRef<HTMLButtonElement>(null);

  // The row is wider than a phone: the open tab may be off screen.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [value]);

  return (
    // Buttons and not ARIA tabs: they filter one list.
    <div
      role="group"
      aria-label="Статус"
      className="-mx-4 mb-4 flex [scrollbar-width:none] gap-1 overflow-x-auto px-4"
    >
      {BOARD_STATUSES.map((status) => {
        const active = status === value;
        return (
          <button
            key={status}
            type="button"
            aria-pressed={active}
            className={cn(
              "flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
              active && "bg-secondary text-brand",
            )}
            ref={active ? activeRef : undefined}
            onClick={() => onChange(status)}
          >
            {STATUS_LABELS[status]}
            <span className="text-xs tabular-nums">{count(status)}</span>
          </button>
        );
      })}
    </div>
  );
}
