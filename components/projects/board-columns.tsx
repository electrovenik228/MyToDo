"use client";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState } from "react";
import {
  isBoardStatus,
  STATUS_LABELS,
  type BoardStatus,
} from "@/lib/projects/labels";
import { useMoveProject } from "@/lib/projects/mutations";
import { indexInColumn, placeAt } from "@/lib/projects/position";
import {
  getColumn,
  NO_STATS,
  type Project,
  type ProjectStats,
} from "@/lib/projects/queries";
import { cn } from "@/lib/utils";
import { MoveMenu } from "./move-menu";
import { ProjectCard } from "./project-card";

type Columns = Partial<Record<BoardStatus, string[]>>;

/**
 * The column under the pointer wins, then the closest card inside it.
 * Plain closest-card detection jumps over empty columns.
 */
const detectCollision: CollisionDetection = (args) => {
  const column = pointerWithin(args).find(({ id }) =>
    isBoardStatus(String(id)),
  );
  if (!column) return [];
  const cards = args.droppableContainers.filter(
    ({ id, data }) =>
      id !== column.id && data.current?.sortable?.containerId === column.id,
  );
  return cards.length === 0
    ? [column]
    : closestCorners({ ...args, droppableContainers: cards });
};

type BoardColumnsProps = {
  /** Every project: hidden cards keep their place when others move. */
  projects: Project[];
  stats: Record<string, ProjectStats> | undefined;
  statuses: readonly BoardStatus[];
  isVisible: (project: Project) => boolean;
  /** Shown instead of cards; gets the status of the empty column. */
  renderEmpty: (status: BoardStatus) => React.ReactNode;
};

export function BoardColumns({
  projects,
  stats,
  statuses,
  isVisible,
  renderEmpty,
}: BoardColumnsProps) {
  const { place } = useMoveProject();
  /** Ids by column while a card is in the air; the cards move as a preview. */
  const [drag, setDrag] = useState<{ id: string; columns: Columns } | null>(
    null,
  );
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // A long press: a shorter touch scrolls the page.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 5 },
    }),
  );

  const byId = new Map(projects.map((project) => [project.id, project]));
  const saved: Columns = Object.fromEntries(
    statuses.map((status) => [
      status,
      getColumn(projects, status)
        .filter(isVisible)
        .map(({ id }) => id),
    ]),
  );
  const columns = drag?.columns ?? saved;
  const active = drag && byId.get(drag.id);

  const findColumn = (id: string) =>
    isBoardStatus(id)
      ? id
      : statuses.find((status) => columns[status]?.includes(id));

  function handleDragOver({ active, over }: DragOverEvent) {
    const id = String(active.id);
    const from = findColumn(id);
    const to = over && findColumn(String(over.id));
    if (!over || !from || !to || from === to) return;

    const target = columns[to] ?? [];
    const overIndex = target.indexOf(String(over.id));
    const activeTop = active.rect.current.translated?.top ?? 0;
    const isBelow = activeTop > over.rect.top + over.rect.height / 2;
    const index =
      overIndex === -1 ? target.length : overIndex + (isBelow ? 1 : 0);
    setDrag({
      id,
      columns: {
        ...columns,
        [from]: columns[from]?.filter((other) => other !== id),
        [to]: target.toSpliced(index, 0, id),
      },
    });
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    setDrag(null);
    const id = String(active.id);
    const status = findColumn(id);
    const project = byId.get(id);
    // Dropped outside of the board: the card goes back.
    if (!over || !status || !project) return;

    const ids = columns[status] ?? [];
    const overIndex = ids.indexOf(String(over.id));
    const order =
      overIndex === -1 ? ids : arrayMove(ids, ids.indexOf(id), overIndex);
    const index = order.indexOf(id);
    if (project.status === status && saved[status]?.indexOf(id) === index) {
      return;
    }

    const others = getColumn(projects, status).filter(
      (other) => other.id !== id,
    );
    const visibleIds = order.filter((other) => other !== id);
    place({
      id,
      status,
      changes: placeAt(others, id, indexInColumn(others, visibleIds, index)),
    });
  }

  return (
    <DndContext
      // A fixed id: the generated one differs between the server and the browser.
      id="projects-board"
      sensors={sensors}
      collisionDetection={detectCollision}
      // Columns change size while a card is over them.
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={({ active }) =>
        setDrag({ id: String(active.id), columns: saved })
      }
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDrag(null)}
    >
      <div className="flex gap-3 md:-mx-8 md:overflow-x-auto md:px-8 md:pb-4">
        {statuses.map((status) => {
          const ids = columns[status] ?? [];
          return (
            <Column key={status} status={status} ids={ids}>
              {ids.length === 0
                ? renderEmpty(status)
                : ids.map((id) => {
                    const project = byId.get(id);
                    return (
                      project && (
                        <SortableCard
                          key={id}
                          project={project}
                          stats={stats?.[id] ?? NO_STATS}
                        />
                      )
                    );
                  })}
            </Column>
          );
        })}
      </div>
      <DragOverlay dropAnimation={null}>
        {active && (
          <ProjectCard
            project={active}
            stats={stats?.[active.id] ?? NO_STATS}
            className="cursor-grabbing shadow-lg"
          />
        )}
      </DragOverlay>
    </DndContext>
  );
}

function Column({
  status,
  ids,
  children,
}: {
  status: BoardStatus;
  ids: string[];
  children: React.ReactNode;
}) {
  const { setNodeRef } = useDroppable({ id: status });
  const titleId = `column-${status}`;
  return (
    <section
      ref={setNodeRef}
      aria-labelledby={titleId}
      className="min-h-[60dvh] w-full min-w-0 md:w-72 md:shrink-0 md:rounded-xl md:bg-muted/50 md:p-2"
    >
      {/* On a phone the open tab already says this. */}
      <h2
        id={titleId}
        className="flex items-center justify-between px-2 pt-1 pb-3 text-sm font-medium max-md:sr-only"
      >
        {STATUS_LABELS[status]}
        <span className="text-muted-foreground">{ids.length}</span>
      </h2>
      <SortableContext
        id={status}
        items={ids}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex flex-col gap-2">{children}</div>
      </SortableContext>
    </section>
  );
}

function SortableCard({
  project,
  stats,
}: {
  project: Project;
  stats: ProjectStats;
}) {
  const { setNodeRef, listeners, transform, transition, isDragging } =
    useSortable({ id: project.id });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        // No text selection or link preview on a long press.
        "touch-manipulation select-none [-webkit-touch-callout:none]",
        isDragging && "opacity-40",
      )}
    >
      <ProjectCard
        project={project}
        stats={stats}
        action={<MoveMenu project={project} />}
      />
    </div>
  );
}
