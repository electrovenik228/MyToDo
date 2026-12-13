import { describe, expect, test } from "vitest";
import {
  formatAgo,
  formatDay,
  formatMoment,
  isPastDay,
  today,
} from "@/lib/dates";

// 23:30 on 13 December in Bishkek (UTC+6).
const lateEvening = new Date("2026-12-13T17:30:00Z");
// 00:30 on 14 December in Bishkek, still the 13th in UTC.
const afterMidnight = new Date("2026-12-13T18:30:00Z");

test("today follows the Bishkek calendar", () => {
  expect(today(lateEvening)).toBe("2026-12-13");
  expect(today(afterMidnight)).toBe("2026-12-14");
});

describe("isPastDay", () => {
  test("the day itself is not late until Bishkek midnight", () => {
    expect(isPastDay("2026-12-13", lateEvening)).toBe(false);
    expect(isPastDay("2026-12-13", afterMidnight)).toBe(true);
    expect(isPastDay("2027-01-01", afterMidnight)).toBe(false);
  });
});

test("formatDay adds the year only when it differs", () => {
  expect(formatDay("2026-12-15", lateEvening)).toMatch(/^15 дек\.?$/);
  expect(formatDay("2027-01-01", lateEvening)).toMatch(/^1 янв\.? 2027$/);
});

test("formatMoment prints Bishkek time", () => {
  expect(formatMoment("2026-12-13T18:30:00Z")).toMatch(
    /^14 дек\.? 2026, 00:30$/,
  );
});

describe("formatAgo", () => {
  const now = new Date("2026-12-13T12:00:00Z");
  test.each([
    ["2026-12-13T12:00:30Z", "только что"],
    ["2026-12-13T11:59:40Z", "только что"],
    ["2026-12-13T11:55:00Z", "5 мин назад"],
    ["2026-12-13T11:00:01Z", "59 мин назад"],
    ["2026-12-13T10:00:00Z", "2 ч назад"],
    ["2026-12-12T12:00:01Z", "23 ч назад"],
    ["2026-12-10T12:00:00Z", "3 дн назад"],
    // Older than a week: the Bishkek date, 19:00 UTC is already the next day there.
    ["2026-12-05T19:00:00Z", "6 дек."],
    ["2025-11-01T00:00:00Z", "1 нояб. 2025"],
  ])("%s → %s", (iso, expected) => {
    expect(formatAgo(iso, now)).toBe(expected);
  });
});
