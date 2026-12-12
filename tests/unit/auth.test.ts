import { afterEach, describe, expect, test, vi } from "vitest";
import { isAllowedEmail } from "@/lib/auth/allowed-email";
import { callbackSchema, codeSchema } from "@/lib/auth/schemas";
import { capSessionAge, SESSION_MAX_AGE } from "@/lib/supabase/cookies";

describe("isAllowedEmail", () => {
  afterEach(() => vi.unstubAllEnvs());

  test("accepts the owner, ignoring case and spaces", () => {
    expect(isAllowedEmail("me@example.com", "me@example.com")).toBe(true);
    expect(isAllowedEmail(" Me@Example.com ", "me@example.com")).toBe(true);
    expect(isAllowedEmail("me@example.com", " ME@example.com\n")).toBe(true);
  });

  test.each([
    "other@example.com",
    "me@example.com.evil.com",
    "xme@example.com",
    "me+1@example.com",
    "",
    null,
    undefined,
  ])("rejects %s", (email) => {
    expect(isAllowedEmail(email, "me@example.com")).toBe(false);
  });

  test("rejects everyone when ALLOWED_EMAIL is empty or missing", () => {
    expect(isAllowedEmail("", "")).toBe(false);
    expect(isAllowedEmail("  ", "  ")).toBe(false);
    vi.stubEnv("ALLOWED_EMAIL", undefined);
    expect(isAllowedEmail("me@example.com")).toBe(false);
    expect(isAllowedEmail(undefined)).toBe(false);
  });

  test("reads ALLOWED_EMAIL by default", () => {
    vi.stubEnv("ALLOWED_EMAIL", "me@example.com");
    expect(isAllowedEmail("me@example.com")).toBe(true);
  });
});

test("code accepts 6 digits with spaces and nothing else", () => {
  expect(codeSchema.parse(" 123 456 ")).toBe("123456");
  for (const bad of ["12345", "1234567", "12a456", ""]) {
    expect(codeSchema.safeParse(bad).success).toBe(false);
  }
});

test("callback needs token_hash with type=email, or code", () => {
  const ok = (value: object) => callbackSchema.safeParse(value).success;
  expect(ok({ token_hash: "x", type: "email" })).toBe(true);
  expect(ok({ code: "x" })).toBe(true);
  expect(ok({ token_hash: "x", type: "recovery" })).toBe(false);
  expect(ok({})).toBe(false);
});

test("session cookies live at most 30 days, deletion still works", () => {
  expect(SESSION_MAX_AGE).toBe(2_592_000);
  expect(capSessionAge({ maxAge: 400 * 86_400 }).maxAge).toBe(SESSION_MAX_AGE);
  expect(capSessionAge({}).maxAge).toBe(SESSION_MAX_AGE);
  expect(capSessionAge({ maxAge: 0, path: "/" })).toEqual({
    maxAge: 0,
    path: "/",
  });
});
