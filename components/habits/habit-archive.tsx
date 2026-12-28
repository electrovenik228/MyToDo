"use client";

import { Archive } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { LoadError } from "@/components/load-error";
import { useHabits } from "@/lib/habits/queries";
import { HabitLink, RoutineSkeleton } from "./routine-screen";

/** Archived habits; the habit's page brings one back. */
export function HabitArchive() {
  const { data, isError, refetch } = useHabits();
  if (!data) {
    return isError ? <LoadError onRetry={refetch} /> : <RoutineSkeleton />;
  }
  const archived = data.filter(({ habit }) => habit.archived);
  if (archived.length === 0) {
    return (
      <EmptyState
        icon={Archive}
        title="Архив пуст"
        hint="Чтобы убрать привычку из рутины, открой её и нажми «В архив»."
      />
    );
  }
  return (
    <ul className="divide-y overflow-hidden rounded-xl border">
      {archived.map(({ habit }) => (
        <li key={habit.id}>
          <HabitLink habit={habit} />
        </li>
      ))}
    </ul>
  );
}
