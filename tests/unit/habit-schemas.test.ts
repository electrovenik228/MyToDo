import { describe, expect, test } from "vitest";
import {
  EXAMPLE_HABITS,
  habitFormSchema,
  parseValue,
  type HabitFormInput,
} from "@/lib/habits/schemas";

const form = (fields: Partial<HabitFormInput> = {}): HabitFormInput => ({
  title: " Чтение ",
  icon: "",
  kind: "boolean",
  target_min: "1",
  target_max: "",
  unit: "",
  schedule_days: [3, 1, 3],
  remind_time: "",
  ...fields,
});

describe("habit form", () => {
  test("empty optional fields become null, days are sorted", () => {
    expect(habitFormSchema.parse(form())).toEqual({
      title: "Чтение",
      icon: null,
      kind: "boolean",
      target_min: 1,
      target_max: null,
      unit: null,
      schedule_days: [1, 3],
      remind_time: null,
    });
  });

  test("fields of another kind do not leak through", () => {
    const filled = { target_min: "10", target_max: "20", unit: "раз" };
    expect(habitFormSchema.parse(form(filled))).toMatchObject({
      target_min: 1,
      target_max: null,
      unit: null,
    });
    expect(
      habitFormSchema.parse(form({ ...filled, kind: "count" })),
    ).toMatchObject({ target_min: 10, target_max: null, unit: "раз" });
    expect(
      habitFormSchema.parse(form({ ...filled, kind: "duration" })),
    ).toMatchObject({ target_min: 10, target_max: 20, unit: null });
  });

  test.each([
    [{ title: " " }],
    [{ schedule_days: [] }],
    [{ schedule_days: [8] }],
    [{ kind: "count", target_min: "0" }],
    [{ kind: "count", target_min: "1.5" }],
    [{ kind: "duration", target_min: "60", target_max: "30" }],
    [{ kind: "duration", target_min: "1441" }],
    [{ remind_time: "25:00" }],
  ] as [Partial<HabitFormInput>][])("refuses %j", (fields) => {
    expect(habitFormSchema.safeParse(form(fields)).success).toBe(false);
  });

  test("the examples are valid", () => {
    for (const habit of EXAMPLE_HABITS) {
      const input = { ...habit, unit: habit.unit ?? "" };
      expect(habitFormSchema.parse(input)).toEqual(habit);
    }
  });
});

test("a typed value is a whole number within the day", () => {
  expect(parseValue("count", " 12 ")).toBe(12);
  expect(parseValue("count", "0")).toBe(0);
  expect(parseValue("duration", "1440")).toBe(1440);
  for (const text of ["", "-1", "1.5", "1e3", "abc", "1441"]) {
    expect(parseValue("duration", text), text).toBeNull();
  }
});
