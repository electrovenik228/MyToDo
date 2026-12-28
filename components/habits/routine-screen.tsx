"use client";

import { Archive, ChevronLeft, ChevronRight, Plus, Repeat } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { LoadError } from "@/components/load-error";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { addDays, formatDayShort } from "@/lib/dates";
import { parseRoutineDay, routineHref, splitByDay } from "@/lib/habits/day";
import { describeHabit } from "@/lib/habits/labels";
import { useAddExamples } from "@/lib/habits/mutations";
import { useHabits, type HabitWithHistory } from "@/lib/habits/queries";
import { BACKDATE_DAYS } from "@/lib/habits/streaks";
import { useToday } from "@/lib/use-today";
import { cn } from "@/lib/utils";
import { DayProgress, HabitList } from "./habit-row";

const HabitFormDialog = dynamic(
  () => import("./habit-form-dialog").then((module) => module.HabitFormDialog),
  { ssr: false },
);

export function RoutineSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

export function RoutineScreen() {
  const today = useToday();
  const params = useSearchParams();
  const { data, isError, refetch } = useHabits();
  const [adding, setAdding] = useState(false);

  if (!today || !data) {
    return isError ? <LoadError onRetry={refetch} /> : <RoutineSkeleton />;
  }

  const hasActive = data.some(({ habit }) => !habit.archived);
  const archived = data.filter(({ habit }) => habit.archived).length;
  const add = (
    <Button className="h-11 px-4" onClick={() => setAdding(true)}>
      <Plus aria-hidden />
      Новая привычка
    </Button>
  );

  return (
    <>
      {hasActive ? (
        <>
          <DayView
            habits={data}
            day={parseRoutineDay(params, today)}
            today={today}
          />
          <div className="mt-6">{add}</div>
        </>
      ) : (
        <EmptyState
          icon={Repeat}
          title="Привычек пока нет"
          hint="Добавь то, что хочешь делать регулярно: приложение посчитает серии."
        >
          <div className="flex flex-col gap-2">
            {add}
            {data.length === 0 && <ExamplesButton />}
          </div>
        </EmptyState>
      )}
      {archived > 0 && (
        <Link
          href="/routine/archive"
          className={buttonVariants({
            variant: "ghost",
            className: "mt-4 -ml-2 h-11 px-2 text-muted-foreground",
          })}
        >
          <Archive aria-hidden />
          Архив: {archived}
        </Link>
      )}
      {adding && <HabitFormDialog open onOpenChange={setAdding} />}
    </>
  );
}

function ExamplesButton() {
  const examples = useAddExamples();
  return (
    <Button
      variant="outline"
      className="h-11 px-4"
      // Stays off after success until the list replaces this screen.
      disabled={examples.isPending || examples.isSuccess}
      onClick={() => examples.mutate()}
    >
      Добавить примеры
    </Button>
  );
}

function DayView({
  habits,
  day,
  today,
}: {
  habits: readonly HabitWithHistory[];
  day: string;
  today: string;
}) {
  const { due, other, done } = splitByDay(habits, day);
  const first = addDays(today, -BACKDATE_DAYS);

  return (
    <>
      <nav aria-label="День" className="mb-3 flex items-center gap-1">
        <DayLink
          label="Предыдущий день"
          href={day > first ? routineHref(addDays(day, -1), today) : null}
        >
          <ChevronLeft aria-hidden />
        </DayLink>
        <h2 className="flex-1 text-center font-medium">
          {day === today
            ? "Сегодня"
            : day === addDays(today, -1)
              ? "Вчера"
              : formatDayShort(day)}
        </h2>
        <DayLink
          label="Следующий день"
          href={day < today ? routineHref(addDays(day, 1), today) : null}
        >
          <ChevronRight aria-hidden />
        </DayLink>
      </nav>
      {due.length > 0 ? (
        <>
          <DayProgress done={done} total={due.length} />
          <div className="mt-3">
            <HabitList items={due} day={day} today={today} />
          </div>
        </>
      ) : (
        <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          На этот день ничего нет в расписании.
        </p>
      )}
      {other.length > 0 && (
        <section aria-labelledby="other-habits" className="mt-6">
          <h2
            id="other-habits"
            className="mb-2 text-sm font-medium text-muted-foreground"
          >
            В другие дни
          </h2>
          <ul className="divide-y overflow-hidden rounded-xl border">
            {other.map(({ habit }) => (
              <li key={habit.id}>
                <HabitLink habit={habit} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function DayLink({
  href,
  label,
  children,
}: {
  href: string | null;
  label: string;
  children: React.ReactNode;
}) {
  const className = cn(
    buttonVariants({ variant: "ghost", size: "icon" }),
    "size-11",
  );
  // The place stays, so the title does not jump.
  if (!href) return <span className="size-11" />;
  return (
    <Link
      href={href}
      replace
      scroll={false}
      aria-label={label}
      className={className}
    >
      {children}
    </Link>
  );
}

/** Name and rules; opens the habit's page. */
export function HabitLink({ habit }: Pick<HabitWithHistory, "habit">) {
  return (
    <Link
      href={`/routine/${habit.id}`}
      className="flex min-h-14 items-center gap-3 px-3 py-2"
    >
      {habit.icon && (
        <span className="text-xl" aria-hidden>
          {habit.icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block break-words">{habit.title}</span>
        <span className="block text-xs text-muted-foreground">
          {describeHabit(habit)}
        </span>
      </span>
      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
    </Link>
  );
}
