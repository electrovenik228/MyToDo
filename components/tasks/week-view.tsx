"use client";

import {
  DndContext,
  DragOverlay,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GoalsBar } from "@/components/goals/goals-bar";
import { LoadError } from "@/components/load-error";
import { Button } from "@/components/ui/button";
import {
  addDays,
  formatDay,
  formatDayShort,
  weekday,
  weekDays,
  weekStart,
  WEEKDAY_SHORT,
} from "@/lib/dates";
import { useMoveTasks } from "@/lib/tasks/mutations";
import { useTaskRange, type Task } from "@/lib/tasks/queries";
import { tasksOn, viewHref } from "@/lib/tasks/views";
import { DESKTOP_QUERY, useMediaQuery } from "@/lib/use-media-query";
import { useToday } from "@/lib/use-today";
import { cn } from "@/lib/utils";
import { TaskRow } from "./task-row";
import { ListSkeleton } from "./views";

const DROP_PREFIX = "day:";

/**
 * Неделя: Monday to Sunday. On a PC seven columns; on a phone a tab per day and the
 * tasks of the chosen one. A task is dragged to another column or onto a day's tab;
 * on a phone the drag starts after a long press, a quick sideways move is a swipe.
 */
export function WeekView({ day }: { day: string | null }) {
  const now = useToday();
  return now ? <Week day={day} now={now} /> : <ListSkeleton />;
}

function Week({ day, now }: { day: string | null; now: string }) {
  const router = useRouter();
  const selected = day ?? now;
  const monday = weekStart(selected);
  const days = weekDays(monday);
  const { data, isError, refetch } = useTaskRange(monday, days[6]!);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const { moveTask } = useMoveTasks();
  const [dragging, setDragging] = useState<Task | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 5 },
    }),
  );

  const go = (next: string) =>
    router.replace(viewHref("week", next), { scroll: false });

  function handleDragEnd({ active, over }: DragEndEvent) {
    setDragging(null);
    const task = data?.find(({ id }) => id === active.id);
    const target = over && String(over.id);
    if (!task || !target?.startsWith(DROP_PREFIX)) return;
    moveTask(task, target.slice(DROP_PREFIX.length));
  }

  const tasks = data?.filter(
    (task) =>
      task.due_date !== null &&
      task.due_date >= monday &&
      task.due_date <= days[6]!,
  );

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label="Прошлая неделя"
          onClick={() => go(addDays(monday, -7))}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <div className="text-center">
          <p className="font-medium">
            {formatDay(monday)} — {formatDay(days[6]!)}
          </p>
          {monday !== weekStart(now) && (
            <button
              type="button"
              className="text-xs text-brand"
              onClick={() => go(now)}
            >
              К текущей неделе
            </button>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label="Следующая неделя"
          onClick={() => go(addDays(monday, 7))}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>

      <GoalsBar period="week" start={monday} />

      {!tasks ? (
        isError ? (
          <LoadError onRetry={() => void refetch()} />
        ) : (
          <ListSkeleton />
        )
      ) : (
        <DndContext
          sensors={sensors}
          // Where the finger is, not how much of the wide row covers a small tab.
          collisionDetection={pointerWithin}
          onDragStart={({ active }) =>
            setDragging(tasks.find(({ id }) => id === active.id) ?? null)
          }
          onDragCancel={() => setDragging(null)}
          onDragEnd={handleDragEnd}
        >
          {isDesktop ? (
            <div className="-mx-1 grid auto-cols-[minmax(13rem,1fr)] grid-flow-col gap-2 overflow-x-auto px-1 pb-2">
              {days.map((d) => (
                <DayColumn
                  key={d}
                  day={d}
                  isToday={d === now}
                  tasks={tasksOn(tasks, d)}
                />
              ))}
            </div>
          ) : (
            <>
              <div
                role="tablist"
                aria-label="Дни недели"
                className="mb-3 grid grid-cols-7 gap-1"
              >
                {days.map((d) => (
                  <DayTab
                    key={d}
                    day={d}
                    isToday={d === now}
                    selected={d === selected}
                    count={
                      tasks.filter(
                        (task) => task.due_date === d && task.status !== "done",
                      ).length
                    }
                    onSelect={() => go(d)}
                  />
                ))}
              </div>
              <section role="tabpanel" aria-label={formatDayShort(selected)}>
                <DayList tasks={tasksOn(tasks, selected)} />
              </section>
            </>
          )}
          <DragOverlay>
            {dragging && (
              <div className="rounded-xl border bg-background px-4 py-3 shadow-lg">
                {dragging.title}
              </div>
            )}
          </DragOverlay>
        </DndContext>
      )}
    </>
  );
}

function DayColumn({
  day,
  isToday,
  tasks,
}: {
  day: string;
  isToday: boolean;
  tasks: Task[];
}) {
  const { setNodeRef, isOver } = useDroppable({ id: DROP_PREFIX + day });
  return (
    <section
      ref={setNodeRef}
      aria-label={formatDayShort(day)}
      data-testid={`week-day-${day}`}
      className={cn(
        "flex min-h-40 flex-col rounded-xl border bg-muted/30 p-1",
        isOver && "ring-2 ring-brand",
      )}
    >
      <h3
        className={cn("px-2 py-2 text-sm font-medium", isToday && "text-brand")}
      >
        {formatDayShort(day)}
      </h3>
      {tasks.length > 0 ? (
        <ul className="flex flex-col divide-y overflow-hidden rounded-lg border bg-background">
          {tasks.map((task) => (
            <DraggableRow key={task.id} task={task} />
          ))}
        </ul>
      ) : (
        <p className="px-2 py-4 text-center text-xs text-muted-foreground">
          Пусто
        </p>
      )}
    </section>
  );
}

function DayTab({
  day,
  isToday,
  selected,
  count,
  onSelect,
}: {
  day: string;
  isToday: boolean;
  selected: boolean;
  count: number;
  onSelect: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: DROP_PREFIX + day });
  return (
    <button
      ref={setNodeRef}
      type="button"
      role="tab"
      aria-selected={selected}
      aria-label={`${formatDayShort(day)}, задач: ${count}`}
      data-testid={`week-tab-${day}`}
      onClick={onSelect}
      className={cn(
        "flex min-h-14 flex-col items-center justify-center rounded-lg border text-xs",
        selected && "border-foreground bg-secondary",
        isToday && "text-brand",
        isOver && "ring-2 ring-brand",
      )}
    >
      <span>{WEEKDAY_SHORT[weekday(day) - 1]}</span>
      <span className="text-base font-medium">{Number(day.slice(8, 10))}</span>
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          count > 0 ? "bg-muted-foreground" : "bg-transparent",
        )}
        aria-hidden
      />
    </button>
  );
}

function DayList({ tasks }: { tasks: Task[] }) {
  if (tasks.length === 0) {
    return (
      <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
        Пусто. Задачу с другого дня можно перетащить на вкладку: долгое нажатие
        и перенос.
      </p>
    );
  }
  return (
    <ul className="divide-y overflow-hidden rounded-xl border">
      {tasks.map((task) => (
        <DraggableRow key={task.id} task={task} />
      ))}
    </ul>
  );
}

function DraggableRow({ task }: { task: Task }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: task.id });
  return (
    <TaskRow
      task={task}
      drag={{ ref: setNodeRef, listeners, dragging: isDragging }}
    />
  );
}
