import { addDays, weekday } from "@/lib/dates";
import type { HabitHistory, HabitVersion } from "./schemas";

/** FR-H-05: how many days back a habit can be logged. The database checks it too. */
export const BACKDATE_DAYS = 7;

/** The goal and schedule in force on a day; days before the first rule follow it. */
export function ruleOn(
  versions: readonly HabitVersion[],
  day: string,
): HabitVersion {
  let rule = versions[0];
  for (const version of versions) {
    if (version.effective_from <= day) rule = version;
  }
  return rule;
}

export const valueOn = (history: HabitHistory, day: string): number =>
  history.logs[day] ?? 0;

export const isScheduled = (history: HabitHistory, day: string): boolean =>
  ruleOn(history.versions, day).schedule_days.includes(weekday(day));

/** FR-H-03: the goal of that day is reached; for a range, its lower bound. */
export const isDone = (history: HabitHistory, day: string): boolean =>
  valueOn(history, day) >= ruleOn(history.versions, day).target_min;

/**
 * done — the goal is reached, on any day;
 * started — something is logged, but less than the goal;
 * missed — nothing on a scheduled day;
 * off — nothing was expected: outside the schedule, archived or before the habit.
 */
export type DayState = "done" | "started" | "missed" | "off";

export function dayState(history: HabitHistory, day: string): DayState {
  if (isDone(history, day)) return "done";
  if (valueOn(history, day) > 0) return "started";
  if (day < history.created_on || !isScheduled(history, day)) return "off";
  return "missed";
}

/** An unfinished day resets the streak only if the habit was due that day. */
const breaksStreak = (history: HabitHistory, day: string): boolean =>
  day >= history.created_on &&
  isScheduled(history, day) &&
  !isDone(history, day);

/**
 * FR-H-04. Every completed day adds one, also outside the schedule. Today does not
 * break the streak until it is over.
 */
export function getStreaks(
  history: HabitHistory,
  today: string,
): { current: number; best: number } {
  let current = 0;
  let best = 0;
  const first = Object.keys(history.logs).sort()[0];
  if (first === undefined) return { current, best };
  for (let day = first; day <= today; day = addDays(day, 1)) {
    if (isDone(history, day)) {
      current += 1;
      best = Math.max(best, current);
    } else if (day !== today && breaksStreak(history, day)) {
      current = 0;
    }
  }
  return { current, best };
}
