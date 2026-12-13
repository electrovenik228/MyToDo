import { ru } from "date-fns/locale";
import { formatInTimeZone } from "date-fns-tz";

export const TIME_ZONE = "Asia/Bishkek";

/** Calendar day in Bishkek as "yyyy-MM-dd", the format of `date` columns. */
export function today(now: Date = new Date()): string {
  return formatInTimeZone(now, TIME_ZONE, "yyyy-MM-dd");
}

/** "2026-12-15" → "15 дек", with the year when it is not the current one. */
export function formatDay(day: string, now: Date = new Date()): string {
  const pattern =
    day.slice(0, 4) === today(now).slice(0, 4) ? "d MMM" : "d MMM yyyy";
  // A calendar day has no time zone: read and print it in UTC.
  return formatInTimeZone(`${day}T00:00:00Z`, "UTC", pattern, { locale: ru });
}

/** A moment in Bishkek time: "15 дек 2026, 14:30". */
export function formatMoment(iso: string): string {
  return formatInTimeZone(iso, TIME_ZONE, "d MMM yyyy, HH:mm", { locale: ru });
}

/** The deadline day itself is not late yet. */
export function isPastDay(day: string, now: Date = new Date()): boolean {
  return day < today(now);
}

/**
 * How long ago, short: "только что", "5 мин назад", "2 ч назад", "3 дн назад";
 * a week and older is the date itself. A moment in the future reads as "только что".
 */
export function formatAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "только что";
  if (minutes < 60) return `${minutes} мин назад`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ч назад`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} дн назад`;
  return formatDay(formatInTimeZone(iso, TIME_ZONE, "yyyy-MM-dd"), now);
}
