import { describe, expect, test } from "vitest";
import { formatDay, formatMoment, isPastDay, today } from "@/lib/dates";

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
