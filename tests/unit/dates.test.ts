import { describe, expect, test } from "vitest";
import {
  addDays,
  addMonths,
  daysBetween,
  daysInMonth,
  formatAgo,
  formatDay,
  formatDayShort,
  formatMoment,
  formatMonth,
  isPastDay,
  isValidDay,
  monthEnd,
  monthGrid,
  monthStart,
  timeOf,
  today,
  weekDays,
  weekStart,
  weekday,
  zonedMoment,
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

describe("calendar days", () => {
  test("addDays and daysBetween cross months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(daysBetween("2026-12-14", "2027-01-04")).toBe(21);
    expect(daysBetween("2026-12-14", "2026-12-10")).toBe(-4);
  });

  test("isValidDay", () => {
    expect(isValidDay("2028-02-29")).toBe(true);
    expect(isValidDay("2027-02-29")).toBe(false);
    expect(isValidDay("2026-04-31")).toBe(false);
    expect(isValidDay("2026-13-01")).toBe(false);
    expect(isValidDay("15.12")).toBe(false);
  });

  test("weekday: Monday is 1, Sunday is 7", () => {
    expect(weekday("2026-12-14")).toBe(1);
    expect(weekday("2026-12-20")).toBe(7);
  });

  test("months", () => {
    expect(monthStart("2026-12-14")).toBe("2026-12-01");
    expect(monthEnd("2026-02-14")).toBe("2026-02-28");
    expect(monthEnd("2028-02-01")).toBe("2028-02-29");
    expect(addMonths("2026-12-31", 1)).toBe("2027-01-01");
    expect(addMonths("2026-01-31", -1)).toBe("2025-12-01");
    expect(daysInMonth(2100, 2)).toBe(28);
  });

  test("monthGrid covers whole weeks Monday to Sunday", () => {
    const grid = monthGrid("2026-12-14");
    // 1 December 2026 is a Tuesday, 31 December a Thursday.
    expect(grid[0]).toBe("2026-11-30");
    expect(grid.at(-1)).toBe("2027-01-03");
    expect(grid).toHaveLength(35);
    // February 2027 starts on Monday and has exactly four weeks.
    expect(monthGrid("2027-02-10")).toHaveLength(28);
  });
});

describe("weeks in Bishkek", () => {
  test("a week runs Monday to Sunday", () => {
    expect(weekStart("2026-12-14")).toBe("2026-12-14");
    expect(weekStart("2026-12-20")).toBe("2026-12-14");
    expect(weekStart("2026-12-21")).toBe("2026-12-21");
    expect(weekStart("2027-01-01")).toBe("2026-12-28");
    expect(weekDays("2026-12-28")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });

  test("Sunday 23:59 and Monday 00:00 in Bishkek are in different weeks", () => {
    // Sunday 20 December, 23:59 in Bishkek.
    const sundayNight = new Date("2026-12-20T17:59:00Z");
    // Monday 21 December, 00:00 in Bishkek; still Sunday in UTC.
    const mondayStart = new Date("2026-12-20T18:00:00Z");
    expect(weekStart(today(sundayNight))).toBe("2026-12-14");
    expect(weekStart(today(mondayStart))).toBe("2026-12-21");
  });
});

describe("moments", () => {
  test("zonedMoment reads the time as Bishkek time", () => {
    expect(zonedMoment("2026-12-14", "14:00")).toBe("2026-12-14T08:00:00.000Z");
    expect(zonedMoment("2026-12-14", "03:00:00")).toBe(
      "2026-12-13T21:00:00.000Z",
    );
  });

  test("timeOf prints Bishkek time", () => {
    expect(timeOf("2026-12-13T21:00:00Z")).toBe("03:00");
  });

  test("short formats", () => {
    expect(formatDayShort("2026-12-14")).toMatch(/^пн, 14 дек\.?$/);
    expect(formatMonth("2026-12-01")).toBe("декабрь 2026");
  });
});
