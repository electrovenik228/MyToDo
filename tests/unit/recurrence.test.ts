import { describe, expect, test } from "vitest";
import {
  describeRecurrence,
  firstOnOrAfter,
  matches,
  nextAfter,
  nextOccurrence,
} from "@/lib/tasks/recurrence";
import { recurrenceSchema, type Recurrence } from "@/lib/tasks/schemas";

const daily: Recurrence = { freq: "daily" };
const weekdays: Recurrence = { freq: "weekdays" };
const monWed: Recurrence = { freq: "weekly", days: [1, 3] };
const monthly = (day_of_month: number): Recurrence => ({
  freq: "monthly",
  day_of_month,
});

describe("daily", () => {
  test("the next day, across months and years", () => {
    expect(nextAfter(daily, "2026-12-14")).toBe("2026-12-15");
    expect(nextAfter(daily, "2026-11-30")).toBe("2026-12-01");
    expect(nextAfter(daily, "2026-12-31")).toBe("2027-01-01");
    expect(nextAfter(daily, "2028-02-28")).toBe("2028-02-29");
  });
});

describe("weekdays", () => {
  test("Friday goes to Monday", () => {
    // 18 December 2026 is a Friday.
    expect(nextAfter(weekdays, "2026-12-18")).toBe("2026-12-21");
    expect(nextAfter(weekdays, "2026-12-19")).toBe("2026-12-21");
    expect(nextAfter(weekdays, "2026-12-20")).toBe("2026-12-21");
  });

  test("other days go to the next day", () => {
    expect(nextAfter(weekdays, "2026-12-14")).toBe("2026-12-15");
  });
});

describe("weekly", () => {
  test("Monday and Wednesday", () => {
    expect(nextAfter(monWed, "2026-12-14")).toBe("2026-12-16");
    expect(nextAfter(monWed, "2026-12-16")).toBe("2026-12-21");
    expect(nextAfter(monWed, "2026-12-15")).toBe("2026-12-16");
  });

  test("one day a week is a week later", () => {
    const sunday: Recurrence = { freq: "weekly", days: [7] };
    expect(nextAfter(sunday, "2026-12-20")).toBe("2026-12-27");
    expect(nextAfter(sunday, "2026-12-28")).toBe("2027-01-03");
  });

  test("days are sorted and unique after parsing", () => {
    expect(recurrenceSchema.parse({ freq: "weekly", days: [5, 1, 5] })).toEqual(
      { freq: "weekly", days: [1, 5] },
    );
    expect(
      recurrenceSchema.safeParse({ freq: "weekly", days: [] }).success,
    ).toBe(false);
  });
});

describe("monthly", () => {
  test("the same day next month", () => {
    expect(nextAfter(monthly(15), "2026-12-15")).toBe("2027-01-15");
    expect(nextAfter(monthly(15), "2026-12-10")).toBe("2026-12-15");
  });

  test("the 31st falls on the last day of shorter months", () => {
    expect(nextAfter(monthly(31), "2026-01-31")).toBe("2026-02-28");
    expect(nextAfter(monthly(31), "2026-02-28")).toBe("2026-03-31");
    expect(nextAfter(monthly(31), "2026-03-31")).toBe("2026-04-30");
    expect(nextAfter(monthly(31), "2026-04-30")).toBe("2026-05-31");
  });

  test("the rule does not drift after a short month", () => {
    let day = "2026-01-30";
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      day = nextAfter(monthly(30), day);
      seen.push(day);
    }
    expect(seen).toEqual([
      "2026-02-28",
      "2026-03-30",
      "2026-04-30",
      "2026-05-30",
    ]);
  });

  test("leap years: February 29 only when it exists", () => {
    expect(nextAfter(monthly(29), "2028-01-29")).toBe("2028-02-29");
    expect(nextAfter(monthly(29), "2027-01-29")).toBe("2027-02-28");
    expect(nextAfter(monthly(31), "2028-01-31")).toBe("2028-02-29");
    // 2100 is not a leap year.
    expect(nextAfter(monthly(29), "2100-01-29")).toBe("2100-02-28");
  });

  test("December to January", () => {
    expect(nextAfter(monthly(1), "2026-12-01")).toBe("2027-01-01");
  });

  test("matches only its day", () => {
    expect(matches(monthly(31), "2026-02-28")).toBe(true);
    expect(matches(monthly(31), "2026-02-27")).toBe(false);
    expect(matches(monthly(15), "2026-12-15")).toBe(true);
  });
});

describe("nextOccurrence", () => {
  test("done on time: from the due date", () => {
    expect(nextOccurrence(daily, "2026-12-14", "2026-12-14")).toBe(
      "2026-12-15",
    );
  });

  test("done late: from the day it was done, not another overdue copy", () => {
    expect(nextOccurrence(daily, "2026-12-10", "2026-12-14")).toBe(
      "2026-12-15",
    );
    expect(nextOccurrence(monthly(1), "2026-10-01", "2026-12-14")).toBe(
      "2027-01-01",
    );
  });

  test("done early: keeps the schedule", () => {
    expect(nextOccurrence(monWed, "2026-12-16", "2026-12-14")).toBe(
      "2026-12-21",
    );
  });
});

test("firstOnOrAfter keeps a matching day", () => {
  expect(firstOnOrAfter(weekdays, "2026-12-14")).toBe("2026-12-14");
  expect(firstOnOrAfter(weekdays, "2026-12-19")).toBe("2026-12-21");
  expect(firstOnOrAfter(monthly(31), "2026-02-01")).toBe("2026-02-28");
});

test("describeRecurrence", () => {
  expect(describeRecurrence(daily)).toBe("Каждый день");
  expect(describeRecurrence(weekdays)).toBe("По будням");
  expect(describeRecurrence(monWed)).toBe("По пн, ср");
  expect(describeRecurrence(monthly(15))).toBe("Каждый месяц, 15-го");
});
