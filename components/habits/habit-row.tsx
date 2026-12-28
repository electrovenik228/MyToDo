"use client";

import { Flame } from "lucide-react";
import Link from "next/link";
import { formatGoal } from "@/lib/habits/labels";
import type { HabitWithHistory } from "@/lib/habits/queries";
import { getStreaks, isDone, ruleOn } from "@/lib/habits/streaks";
import { cn } from "@/lib/utils";
import { HabitCheck, HabitStepper } from "./habit-controls";

/** A habit on one day: the check, the name (opens its page), the streak and − / +. */
export function HabitRow({
  item,
  day,
  today,
}: {
  item: HabitWithHistory;
  day: string;
  today: string;
}) {
  const { habit, history } = item;
  const { current } = getStreaks(history, today);
  const goal = formatGoal(habit, ruleOn(history.versions, day));

  return (
    <li
      className="rounded-xl border p-2"
      data-testid="habit-row"
      data-habit-title={habit.title}
    >
      <div className="flex items-center gap-1">
        <HabitCheck item={item} day={day} label={habit.title} />
        <Link
          href={`/routine/${habit.id}`}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-2"
        >
          {habit.icon && (
            <span className="text-xl" aria-hidden>
              {habit.icon}
            </span>
          )}
          <span className="min-w-0 flex-1 text-base break-words">
            {habit.title}
          </span>
        </Link>
        <Streak value={current} active={isDone(history, today)} />
      </div>
      {habit.kind !== "boolean" && (
        <HabitStepper
          item={item}
          day={day}
          label={habit.title}
          suffix={`из ${goal}`}
          className="mt-1"
        />
      )}
    </li>
  );
}

function Streak({ value, active }: { value: number; active: boolean }) {
  if (value === 0) return null;
  return (
    <span
      data-testid="habit-streak"
      className={cn(
        "flex shrink-0 items-center gap-0.5 px-2 text-sm font-medium tabular-nums",
        active ? "text-brand" : "text-muted-foreground",
      )}
    >
      <Flame className="size-4" aria-hidden />
      <span className="sr-only">Серия, дней: </span>
      {value}
    </span>
  );
}

export function HabitList({
  items,
  day,
  today,
}: {
  items: readonly HabitWithHistory[];
  day: string;
  today: string;
}) {
  return (
    <ul className="grid gap-2 md:grid-cols-2">
      {items.map((item) => (
        <HabitRow key={item.habit.id} item={item} day={day} today={today} />
      ))}
    </ul>
  );
}

/** «3 из 5» with a bar. */
export function DayProgress({ done, total }: { done: number; total: number }) {
  return (
    <div className="flex items-center gap-3">
      <div
        aria-hidden
        className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-brand transition-[width]"
          style={{ width: `${total === 0 ? 0 : (done / total) * 100}%` }}
        />
      </div>
      <p
        data-testid="routine-progress"
        className="text-sm text-muted-foreground tabular-nums"
      >
        {done} из {total}
      </p>
    </div>
  );
}
