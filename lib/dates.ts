import { ru } from "date-fns/locale";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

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

// Calendar days below are "yyyy-MM-dd" strings. Arithmetic on them runs in UTC,
// where a day is always 24 hours, so the device's time zone never leaks in.

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function toUtc(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

function fromUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** A real calendar day: "2026-02-30" is not one. */
export function isValidDay(day: string): boolean {
  const match = DAY_RE.exec(day);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

/** "2026-12-31" + 1 → "2027-01-01". */
export function addDays(day: string, amount: number): string {
  const date = toUtc(day);
  date.setUTCDate(date.getUTCDate() + amount);
  return fromUtc(date);
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);
}

/** 1 = Monday … 7 = Sunday, as in habits.schedule_days. */
export function weekday(day: string): number {
  return toUtc(day).getUTCDay() || 7;
}

/** Monday of the week the day belongs to; weeks run Monday to Sunday. */
export function weekStart(day: string): string {
  return addDays(day, 1 - weekday(day));
}

/** The seven days of the week that starts on `monday`. */
export function weekDays(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** 1st of the day's month. */
export function monthStart(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

/** 1st of the month `amount` months away. */
export function addMonths(day: string, amount: number): string {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7)) - 1 + amount;
  const date = new Date(Date.UTC(year, month, 1));
  return fromUtc(date);
}

/** month is 1–12. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Last day of the day's month. */
export function monthEnd(day: string): string {
  return addDays(addMonths(day, 1), -1);
}

/**
 * Days of a month calendar: whole weeks from the Monday on or before the 1st to the
 * Sunday on or after the last day.
 */
export function monthGrid(day: string): string[] {
  const first = weekStart(monthStart(day));
  const last = addDays(weekStart(monthEnd(day)), 6);
  return Array.from({ length: daysBetween(first, last) + 1 }, (_, i) =>
    addDays(first, i),
  );
}

/** "пн", "вт" … for 1–7. */
export const WEEKDAY_SHORT = [
  "пн",
  "вт",
  "ср",
  "чт",
  "пт",
  "сб",
  "вс",
] as const;

/** "пн, 15 дек". */
export function formatDayShort(day: string): string {
  return `${WEEKDAY_SHORT[weekday(day) - 1]}, ${formatInTimeZone(
    toUtc(day),
    "UTC",
    "d MMM",
    { locale: ru },
  )}`;
}

/** "декабрь 2026". */
export function formatMonth(day: string): string {
  return formatInTimeZone(toUtc(day), "UTC", "LLLL yyyy", { locale: ru });
}

/** "дек", without the dot some months get. */
export function formatMonthShort(day: string): string {
  return formatInTimeZone(toUtc(day), "UTC", "LLL", { locale: ru }).replace(
    ".",
    "",
  );
}

/** A day and a time in Bishkek → ISO moment for timestamptz columns. */
export function zonedMoment(day: string, time: string): string {
  return fromZonedTime(
    `${day}T${time.slice(0, 5)}:00`,
    TIME_ZONE,
  ).toISOString();
}

/** Time of day of a moment in Bishkek: "14:30". */
export function timeOf(iso: string): string {
  return formatInTimeZone(iso, TIME_ZONE, "HH:mm");
}

/** "14:00:00" from the database → "14:00". */
export function shortTime(time: string): string {
  return time.slice(0, 5);
}
