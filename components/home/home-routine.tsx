"use client";

import { ChevronRight, Repeat } from "lucide-react";
import Link from "next/link";
import { DayProgress, HabitList } from "@/components/habits/habit-row";
import { LoadError } from "@/components/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { splitByDay } from "@/lib/habits/day";
import { useHabits } from "@/lib/habits/queries";
import { useToday } from "@/lib/use-today";

/** «Рутина»: today's habits, ticked in place. */
export function HomeRoutine() {
  const today = useToday();
  const { data, isError, refetch } = useHabits();

  let body: React.ReactNode;
  if (!today || !data) {
    body = isError ? (
      <LoadError onRetry={refetch} />
    ) : (
      <Skeleton className="h-32 w-full" />
    );
  } else if (!data.some(({ habit }) => !habit.archived)) {
    body = (
      <Link
        href="/routine"
        className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed px-3 py-3 text-sm text-muted-foreground"
      >
        <Repeat className="size-4" aria-hidden />
        Добавь первую привычку в разделе «Рутина»
      </Link>
    );
  } else {
    const { due, done } = splitByDay(data, today);
    body = (
      <>
        {due.length > 0 ? (
          <div className="flex flex-col gap-3">
            <DayProgress done={done} total={due.length} />
            <HabitList items={due} day={today} today={today} />
          </div>
        ) : (
          <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            На сегодня в рутине ничего нет.
          </p>
        )}
        <Link
          href="/routine"
          className="flex min-h-11 items-center gap-1 text-sm text-brand hover:underline"
        >
          Вся рутина
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </>
    );
  }

  return (
    <section aria-labelledby="home-routine" className="mb-8">
      <h2 id="home-routine" className="mb-2 text-lg font-medium">
        Рутина
      </h2>
      {body}
    </section>
  );
}
