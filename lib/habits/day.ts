import { addDays, isValidDay } from "@/lib/dates";
import type { HabitWithHistory } from "./queries";
import { BACKDATE_DAYS, isDone, isScheduled, valueOn } from "./streaks";

/** `?d=2026-12-27`: a day that can still be logged, otherwise today. */
export function parseRoutineDay(params: URLSearchParams, today: string) {
  const day = params.get("d");
  return day &&
    isValidDay(day) &&
    day <= today &&
    day >= addDays(today, -BACKDATE_DAYS)
    ? day
    : today;
}

export const routineHref = (day: string, today: string): string =>
  day === today ? "/routine" : `/routine?d=${day}`;

/** Active habits split into those due on the day and the others. */
export function splitByDay(habits: readonly HabitWithHistory[], day: string) {
  const active = habits.filter(({ habit }) => !habit.archived);
  // Logged outside the schedule: shown, or the entry could not be seen or undone.
  const isDue = ({ history }: HabitWithHistory) =>
    isScheduled(history, day) || valueOn(history, day) > 0;
  const due = active.filter(isDue);
  return {
    due,
    other: active.filter((item) => !isDue(item)),
    done: due.filter(({ history }) => isDone(history, day)).length,
  };
}
