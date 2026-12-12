import { describe, expect, it } from "vitest";
import {
  BOTTOM_NAV_ITEMS,
  isActivePath,
  NAV_ITEMS,
  PROFILE_MENU_ITEMS,
} from "@/components/layout/nav-items";

const labels = (items: readonly { label: string }[]) =>
  items.map((item) => item.label);

describe("navigation config", () => {
  it("has 8 sections with unique links", () => {
    expect(NAV_ITEMS).toHaveLength(8);
    expect(new Set(NAV_ITEMS.map((item) => item.href)).size).toBe(8);
  });

  it("splits sections between the bottom bar and the profile menu", () => {
    expect(labels(BOTTOM_NAV_ITEMS)).toEqual([
      "Главная",
      "Проекты",
      "Задачи",
      "Рутина",
      "Деньги",
    ]);
    expect(labels(PROFILE_MENU_ITEMS)).toEqual([
      "Аналитика",
      "Долги",
      "Настройки",
    ]);
  });
});

describe("isActivePath", () => {
  it.each([
    ["/", "/", true],
    ["/tasks", "/", false],
    ["/projects", "/projects", true],
    ["/projects/42", "/projects", true],
    ["/projects-old", "/projects", false],
  ])("path %s, link %s → %s", (pathname, href, expected) => {
    expect(isActivePath(pathname, href)).toBe(expected);
  });
});
