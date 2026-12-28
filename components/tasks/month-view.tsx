"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { GoalsBar } from "@/components/goals/goals-bar";
import { LoadError } from "@/components/load-error";
import { Button } from "@/components/ui/button";
import {
  addMonths,
  formatDayShort,
  formatMonth,
  monthGrid,
  monthStart,
  WEEKDAY_SHORT,
} from "@/lib/dates";
import { useTaskRange } from "@/lib/tasks/queries";
import { tasksOn, viewHref } from "@/lib/tasks/views";
import { useToday } from "@/lib/use-today";
import { cn } from "@/lib/utils";
import { TaskList } from "./task-row";
import { ListSkeleton } from "./views";

/** Месяц: a calendar; a tap on a day shows its tasks below. */
export function MonthView({ day }: { day: string | null }) {
  const now = useToday();
  return now ? <Month day={day} now={now} /> : <ListSkeleton />;
}

function Month({ day, now }: { day: string | null; now: string }) {
  const router = useRouter();
  const selected = day ?? now;
  const first = monthStart(selected);
  const grid = monthGrid(first);
  const { data, isError, refetch } = useTaskRange(grid[0]!, grid.at(-1)!);

  const go = (next: string) =>
    router.replace(viewHref("month", next), { scroll: false });

  const openCount = (d: string) =>
    data?.filter((task) => task.due_date === d && task.status !== "done")
      .length ?? 0;
  const dayTasks = data ? tasksOn(data, selected) : [];

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label="Прошлый месяц"
          onClick={() => go(addMonths(first, -1))}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <div className="text-center">
          <p className="font-medium first-letter:uppercase">
            {formatMonth(first)}
          </p>
          {first !== monthStart(now) && (
            <button
              type="button"
              className="text-xs text-brand"
              onClick={() => go(now)}
            >
              К текущему месяцу
            </button>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label="Следующий месяц"
          onClick={() => go(addMonths(first, 1))}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>

      <GoalsBar period="month" start={first} />

      {!data && isError ? (
        <LoadError onRetry={() => void refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-7 gap-1" role="grid">
            {WEEKDAY_SHORT.map((label) => (
              <div
                key={label}
                role="columnheader"
                className="py-1 text-center text-xs text-muted-foreground"
              >
                {label}
              </div>
            ))}
            {grid.map((d) => {
              const count = openCount(d);
              const inMonth = d.slice(0, 7) === first.slice(0, 7);
              return (
                <button
                  key={d}
                  type="button"
                  role="gridcell"
                  aria-selected={d === selected}
                  aria-label={`${formatDayShort(d)}, задач: ${count}`}
                  data-testid={`month-day-${d}`}
                  onClick={() => go(d)}
                  className={cn(
                    "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-sm",
                    !inMonth && "text-muted-foreground/60",
                    d === now && "font-semibold text-brand",
                    d === selected && "bg-secondary ring-1 ring-foreground",
                  )}
                >
                  {Number(d.slice(8, 10))}
                  <span
                    className={cn(
                      "min-w-4 rounded-full px-1 text-[10px] leading-4",
                      count > 0
                        ? "bg-muted-foreground/20 text-foreground"
                        : "invisible",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <section className="mt-6" aria-labelledby="month-day-title">
            <h2 id="month-day-title" className="mb-2 font-medium">
              {formatDayShort(selected)}
            </h2>
            {!data ? (
              <ListSkeleton />
            ) : dayTasks.length > 0 ? (
              <TaskList tasks={dayTasks} />
            ) : (
              <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                В этот день задач нет
              </p>
            )}
          </section>
        </>
      )}
    </>
  );
}
