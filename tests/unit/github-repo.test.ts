import { describe, expect, test } from "vitest";
import {
  commitTitle,
  githubErrorText,
  GITHUB_ERROR_TEXT,
  isValidBranch,
  parseGithubRepo,
  sameRepo,
} from "@/lib/github/repo";

describe("parseGithubRepo", () => {
  test.each([
    ["me/site", "me/site"],
    ["Me/My.Site_2", "Me/My.Site_2"],
    ["https://github.com/me/site", "me/site"],
    ["http://www.github.com/me/site/", "me/site"],
    ["github.com/me/site.git", "me/site"],
    ["https://github.com/me/site/tree/dev/src?tab=readme#top", "me/site"],
    ["git@github.com:me/site.git", "me/site"],
  ])("%s → %s", (input, expected) => {
    expect(parseGithubRepo(input)).toBe(expected);
  });

  test.each([
    "",
    "site",
    "https://gitlab.com/me/site",
    "me/..",
    "me/ site",
    "me_/site",
    "https://github.com/me",
  ])("refuses %j", (input) => {
    expect(parseGithubRepo(input)).toBeNull();
  });
});

describe("isValidBranch", () => {
  test.each(["main", "dev", "feature/login", "release-1.2", "fix_42"])(
    "accepts %s",
    (branch) => expect(isValidBranch(branch)).toBe(true),
  );
  test.each([
    "feature branch",
    "a..b",
    "-dev",
    "dev/",
    "dev.lock",
    "a~1",
    "a:b",
    "a//b",
    "x".repeat(256),
  ])("refuses %j", (branch) => expect(isValidBranch(branch)).toBe(false));
});

test("sameRepo ignores case", () => {
  expect(sameRepo("Me/Site", "me/site")).toBe(true);
  expect(sameRepo("me/site", "me/site2")).toBe(false);
});

test("commitTitle keeps the first line", () => {
  expect(commitTitle("Add form\r\n\r\nBody")).toBe("Add form");
  expect(commitTitle("")).toBe("");
});

test("githubErrorText: known codes, unknown ones and no error", () => {
  expect(githubErrorText(null)).toBeNull();
  expect(githubErrorText("rate_limited")).toBe(GITHUB_ERROR_TEXT.rate_limited);
  expect(githubErrorText("что-то новое")).toBe(GITHUB_ERROR_TEXT.unknown);
});
