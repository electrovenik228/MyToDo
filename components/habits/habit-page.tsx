"use client";

import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Pencil,
  Repeat,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { use, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { LoadError } from "@/components/load-error";
import { Button, buttonVariants } from "@/components/ui/button";
import { addDays, formatDayShort } from "@/lib/dates";
import { describeHabit } from "@/lib/habits/labels";
import { useArchiveHabit } from "@/lib/habits/mutations";
import { useHabits, type HabitWithHistory } from "@/lib/habits/queries";
import { BACKDATE_DAYS, getStreaks, isScheduled } from "@/lib/habits/streaks";
import { useToday } from "@/lib/use-today";
import { HabitCheck, HabitStepper } from "./habit-controls";
import { Heatmap } from "./heatmap";
import { RoutineSkeleton } from "./routine-screen";

const HabitFormDialog = dynamic(
  () => import("./habit-form-dialog").then((module) => module.HabitFormDialog),
  { ssr: false },
);

export function HabitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const today = useToday();
  const { data, isError, refetch } = useHabits();

  if (!today || !data) {
    return isError ? <LoadError onRetry={refetch} /> : <RoutineSkeleton />;
  }
  const item = data.find(({ habit }) => habit.id === id);
  if (!item) {
    return (
      <EmptyState
        icon={Repeat}
        title="Привычка не найдена"
        hint="Возможно, ссылка устарела."
      >
        <Link
          href="/routine"
          className={buttonVariants({ className: "h-11 px-4" })}
        >
          К рутине
        </Link>
      </EmptyState>
    );
  }
  return <HabitDetails item={item} today={today} />;
}

function HabitDetails({
  item,
  today,
}: {
  item: HabitWithHistory;
  today: string;
}) {
  const { habit, history } = item;
  const { current, best } = getStreaks(history, today);

  return (
    <div className="flex flex-col gap-8">
      <HabitHeader item={item} />
      <dl className="grid grid-cols-2 gap-2">
        {[
          ["Текущая серия", current],
          ["Лучшая серия", best],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border px-4 py-3">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-semibold">
              {value}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                дн
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="habit-year">
        <h2 id="habit-year" className="mb-2 text-lg font-medium">
          Год
        </h2>
        <Heatmap history={history} today={today} />
      </section>
      {!habit.archived && <LastDays item={item} today={today} />}
    </div>
  );
}

function HabitHeader({ item: { habit } }: { item: HabitWithHistory }) {
  const archive = useArchiveHabit();
  const [editing, setEditing] = useState(false);

  return (
    <header>
      <Link
        href={habit.archived ? "/routine/archive" : "/routine"}
        className={buttonVariants({
          variant: "ghost",
          className: "-ml-2 h-11 px-2 text-muted-foreground",
        })}
      >
        <ArrowLeft aria-hidden />
        {habit.archived ? "Архив" : "Рутина"}
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight break-words">
        {habit.icon && <span aria-hidden>{habit.icon} </span>}
        {habit.title}
      </h1>
      <p className="mt-1 text-muted-foreground">{describeHabit(habit)}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {!habit.archived && (
          <Button
            variant="outline"
            className="h-11 px-3"
            onClick={() => setEditing(true)}
          >
            <Pencil aria-hidden />
            Изменить
          </Button>
        )}
        <Button
          variant="outline"
          className="h-11 px-3"
          disabled={archive.isPending}
          onClick={() => archive.mutate({ habit, archived: !habit.archived })}
        >
          {habit.archived ? (
            <ArchiveRestore aria-hidden />
          ) : (
            <Archive aria-hidden />
          )}
          {habit.archived ? "Вернуть из архива" : "В архив"}
        </Button>
      </div>
      {editing && (
        <HabitFormDialog habit={habit} open onOpenChange={setEditing} />
      )}
    </header>
  );
}

/** Every day that can still be changed, scheduled or not. */
function LastDays({ item, today }: { item: HabitWithHistory; today: string }) {
  const days = Array.from({ length: BACKDATE_DAYS + 1 }, (_, i) =>
    addDays(today, -i),
  );
  return (
    <section aria-labelledby="habit-days">
      <h2 id="habit-days" className="mb-2 text-lg font-medium">
        Последние дни
      </h2>
      <ul className="divide-y rounded-xl border">
        {days.map((day, index) => {
          const label =
            index === 0
              ? "Сегодня"
              : index === 1
                ? "Вчера"
                : formatDayShort(day);
          return (
            <li
              key={day}
              data-testid="habit-day"
              data-day={day}
              className="flex min-h-14 items-center gap-1 pr-2"
            >
              <HabitCheck item={item} day={day} label={label} />
              <span className="min-w-0 flex-1">
                <span className="block">{label}</span>
                {!isScheduled(item.history, day) && (
                  <span className="block text-xs text-muted-foreground">
                    вне расписания
                  </span>
                )}
              </span>
              {item.habit.kind !== "boolean" && (
                <HabitStepper
                  item={item}
                  day={day}
                  label={label}
                  className="w-40 shrink-0"
                />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
