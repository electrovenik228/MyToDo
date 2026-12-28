import { shortTime, WEEKDAY_SHORT } from "@/lib/dates";
import type { Habit } from "./queries";
import type { HabitKind } from "./schemas";

export const KIND_LABELS: Record<HabitKind, string> = {
  boolean: "Да / нет",
  count: "Количество",
  duration: "Время",
};

export const ICONS = [
  "💪",
  "🏃",
  "🚶",
  "🚴",
  "🏊",
  "🧘",
  "💧",
  "🥗",
  "💊",
  "😴",
  "📖",
  "✍️",
  "💻",
  "🎸",
  "🧹",
  "🙏",
] as const;

type Goal = { target_min: number; target_max: number | null };

/** "10 раз", "60–120 мин"; nothing for a yes/no habit. */
export function formatGoal(
  { kind, unit }: Pick<Habit, "kind" | "unit">,
  { target_min, target_max }: Goal,
): string {
  if (kind === "boolean") return "";
  const range =
    target_max !== null && target_max > target_min
      ? `${target_min}–${target_max}`
      : String(target_min);
  const suffix = kind === "duration" ? "мин" : unit;
  return suffix ? `${range} ${suffix}` : range;
}

/** "каждый день", "по будням", "пн, ср". */
export function formatSchedule(days: readonly number[]): string {
  if (days.length === 7) return "каждый день";
  if (days.join() === "1,2,3,4,5") return "по будням";
  return days.map((day) => WEEKDAY_SHORT[day - 1]).join(", ");
}

/** "10 раз · по будням · 08:00". */
export const describeHabit = (habit: Habit): string =>
  [
    formatGoal(habit, habit),
    formatSchedule(habit.schedule_days),
    habit.remind_time && shortTime(habit.remind_time),
  ]
    .filter(Boolean)
    .join(" · ");
