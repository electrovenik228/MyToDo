import { describe, expect, test } from "vitest";
import { formatMoney, formatNumber, parseMoney } from "@/lib/money";

// Non-breaking spaces are shown as plain ones to keep the cases readable.
const plain = (text: string) => text.replaceAll(" ", " ");

test.each([
  [0, "0 сом"],
  [450, "450 сом"],
  [1000, "1 000 сом"],
  [35_000, "35 000 сом"],
  [1_234_567, "1 234 567 сом"],
  [-12_500, "−12 500 сом"],
])("formatMoney(%d)", (amount, expected) => {
  expect(plain(formatMoney(amount))).toBe(expected);
});

test("the amount does not break across lines", () => {
  expect(formatMoney(35_000)).not.toContain(" ");
});

describe("parseMoney", () => {
  test.each([
    ["35000", 35_000],
    ["35 000", 35_000],
    [" 35 000 сом ", 35_000],
    ["007", 7],
  ])("reads %j", (input, expected) => {
    expect(parseMoney(input)).toBe(expected);
  });

  test.each([
    "",
    "0",
    "-5",
    "12.5",
    "12,5",
    "1e5",
    "сом",
    "abc",
    "9".repeat(17),
  ])("rejects %j", (input) => {
    expect(parseMoney(input)).toBeNull();
  });

  test("reads back what formatNumber prints", () => {
    expect(parseMoney(formatNumber(1_234_567))).toBe(1_234_567);
  });
});
