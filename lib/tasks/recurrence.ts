import {
  addDays,
  addMonths,
  daysInMonth,
  weekday,
  WEEKDAY_SHORT,
} from "@/lib/dates";
import type { Recurrence } from "./schemas";

/** The day of a monthly rule in a given month: the 31st becomes the last day. */
function monthlyDay(monthFirst: string, dayOfMonth: number): string {
  const year = Number(monthFirst.slice(0, 4));
  const month = Number(monthFirst.slice(5, 7));
  const day = Math.min(dayOfMonth, daysInMonth(year, month));
  return `${monthFirst.slice(0, 8)}${String(day).padStart(2, "0")}`;
}

/** Whether the rule falls on the day. */
export function matches(rule: Recurrence, day: string): boolean {
  switch (rule.freq) {
    case "daily":
      return true;
    case "weekdays":
      return weekday(day) <= 5;
    case "weekly":
      return rule.days.includes(weekday(day));
    case "monthly":
      return monthlyDay(`${day.slice(0, 7)}-01`, rule.day_of_month) === day;
  }
}

/** First day of the rule strictly after `day`. */
export function nextAfter(rule: Recurrence, day: string): string {
  if (rule.freq === "monthly") {
    const thisMonth = monthlyDay(`${day.slice(0, 7)}-01`, rule.day_of_month);
    if (thisMonth > day) return thisMonth;
    return monthlyDay(addMonths(day, 1), rule.day_of_month);
  }
  // Every weekly rule has a day within the next seven.
  for (let i = 1; i <= 7; i++) {
    const candidate = addDays(day, i);
    if (matches(rule, candidate)) return candidate;
  }
  throw new Error("recurrence without days");
}

/** First day of the rule on or after `day`: the date of a new series. */
export function firstOnOrAfter(rule: Recurrence, day: string): string {
  return matches(rule, day) ? day : nextAfter(rule, day);
}

/**
 * Date of the occurrence after the one due on `dueDate`, completed on `doneOn`.
 * Counted from the later of the two: a daily task done three days late comes back
 * tomorrow, not as another overdue copy; done early, it keeps its schedule.
 */
export function nextOccurrence(
  rule: Recurrence,
  dueDate: string,
  doneOn: string,
): string {
  return nextAfter(rule, dueDate > doneOn ? dueDate : doneOn);
}

/** "Каждый день", "По будням", "По пн, ср", "Каждый месяц, 15-го". */
export function describeRecurrence(rule: Recurrence): string {
  switch (rule.freq) {
    case "daily":
      return "Каждый день";
    case "weekdays":
      return "По будням";
    case "weekly":
      return rule.days.length === 7
        ? "Каждый день"
        : `По ${rule.days.map((day) => WEEKDAY_SHORT[day - 1]).join(", ")}`;
    case "monthly":
      return `Каждый месяц, ${rule.day_of_month}-го`;
  }
}
