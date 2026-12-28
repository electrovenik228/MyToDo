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

/** Half a year is 27 columns; the second half has one less and keeps the cell size. */
export const HALF = 27;

/**
 * Two half-years for a narrow screen. A month name is wider than its column: at the
 * right edge it would not fit, so it moves to the start of the second half.
 */
export function splitHeatmap(
  weeks: readonly HeatmapWeek[],
): [HeatmapWeek[], HeatmapWeek[]] {
  const first = weeks.slice(0, HALF);
  const second = weeks.slice(HALF);
  let moved: string | null = null;
  for (let i = HALF - 2; i < first.length; i++) {
    moved ??= first[i].month;
    first[i] = { ...first[i], month: null };
  }
  if (moved && second[0]) {
    second[0] = { ...second[0], month: second[0].month ?? moved };
  }
  // The last weeks of the year: here the name has nowhere to go.
  for (let i = HALF - 2; i < second.length; i++) {
    second[i] = { ...second[i], month: null };
  }
  return [first, second];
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
