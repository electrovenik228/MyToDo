import { describe, expect, test } from "vitest";
import {
  countFilters,
  hasFilters,
  matchesFilters,
  NO_FILTERS,
  parseFilters,
  parseTab,
  withFilters,
  type ProjectFilters,
} from "@/lib/projects/filters";

const parse = (query: string) => parseFilters(new URLSearchParams(query));

describe("parseFilters", () => {
  test("an empty query means no filters", () => {
    expect(parse("")).toEqual(NO_FILTERS);
    expect(hasFilters(parse(""))).toBe(false);
  });

  test("reads every group", () => {
    expect(
      parse("type=client&type=own&priority=high&tag=сайт&tag=seo&q=лендинг"),
    ).toEqual({
      types: ["client", "own"],
      priorities: ["high"],
      tags: ["сайт", "seo"],
      search: "лендинг",
    });
  });

  test("drops unknown values and repeats", () => {
    expect(
      parse("type=hack&type=own&type=own&priority=&tag=&tag=a&tag=a"),
    ).toEqual({ ...NO_FILTERS, types: ["own"], tags: ["a"] });
  });
});

test("filters survive the trip through the URL", () => {
  const filters: ProjectFilters = {
    types: ["study"],
    priorities: ["low", "high"],
    tags: ["a, b", "c&d=e", "тег"],
    search: "50% + налог",
  };
  expect(parse(withFilters("", filters).toString())).toEqual(filters);
});

test("withFilters keeps the open tab and removes old filters", () => {
  const params = withFilters("status=paused&type=own&q=x", NO_FILTERS);
  expect(params.toString()).toBe("status=paused");
});

test("parseTab falls back to ideas", () => {
  expect(parseTab(new URLSearchParams("status=done"))).toBe("done");
  expect(parseTab(new URLSearchParams("status=archived"))).toBe("idea");
  expect(parseTab(new URLSearchParams(""))).toBe("idea");
});

test("countFilters does not count the search", () => {
  expect(countFilters(parse("type=own&tag=a&tag=b&q=x"))).toBe(3);
});

describe("matchesFilters", () => {
  const project = {
    title: "Сайт для Асана",
    type: "client",
    priority: "high",
    tags: ["сайт", "seo"],
  } as const;
  const matches = (filters: Partial<ProjectFilters>) =>
    matchesFilters(
      { ...project, tags: [...project.tags] },
      { ...NO_FILTERS, ...filters },
    );

  test("any value inside a group", () => {
    expect(matches({ types: ["own", "client"] })).toBe(true);
    expect(matches({ tags: ["нет", "seo"] })).toBe(true);
    expect(matches({ types: ["own"] })).toBe(false);
  });

  test("all groups together", () => {
    expect(matches({ types: ["client"], priorities: ["high"] })).toBe(true);
    expect(matches({ types: ["client"], priorities: ["low"] })).toBe(false);
  });

  test("search ignores case and outer spaces", () => {
    expect(matches({ search: " АСАНА " })).toBe(true);
    expect(matches({ search: "бот" })).toBe(false);
  });
});
