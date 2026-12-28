import { addDays, daysBetween, formatMonthShort, weekStart } from "@/lib/dates";
import type { HabitHistory } from "./schemas";
import { dayState, type DayState } from "./streaks";

export const HEATMAP_WEEKS = 53;

export type HeatmapDay = { day: string; state: DayState };
export type HeatmapWeek = {
  /** The month that starts in this week: "янв". */
  month: string | null;
  /** From Monday; the current week ends with today. */
  days: HeatmapDay[];
};

/** The last 53 weeks up to today, as on GitHub. */
export function getHeatmap(
  history: HabitHistory,
  today: string,
): HeatmapWeek[] {
  const first = addDays(weekStart(today), -7 * (HEATMAP_WEEKS - 1));
  return Array.from({ length: HEATMAP_WEEKS }, (_, week) => {
    const monday = addDays(first, week * 7);
    const length = Math.min(7, daysBetween(monday, today) + 1);
    const days = Array.from({ length }, (_, i) => {
      const day = addDays(monday, i);
      return { day, state: dayState(history, day) };
    });
    const start = days.find(({ day }) => day.endsWith("-01"));
    return { month: start ? formatMonthShort(start.day) : null, days };
  });
}

/** For the text under the map: completed days and days that were due. */
export function summarize(weeks: readonly HeatmapWeek[], today: string) {
  let done = 0;
  let missed = 0;
  for (const { day, state } of weeks.flatMap((week) => week.days)) {
    if (state === "done") done += 1;
    // Today is not over yet.
    else if (state !== "off" && day !== today) missed += 1;
  }
  return { done, missed };
}
