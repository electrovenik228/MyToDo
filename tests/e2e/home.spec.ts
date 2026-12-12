import { expect, test } from "@playwright/test";
import {
  BOTTOM_NAV_ITEMS,
  NAV_ITEMS,
  PROFILE_MENU_ITEMS,
} from "../../components/layout/nav-items";

test("home page loads", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("MyToDo");
  await expect(
    page.getByRole("heading", { level: 1, name: "Главная" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Добавить" })).toBeVisible();
});

test("every section opens from the navigation", async ({ page, isMobile }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Основная навигация" });
  const heading = (name: string) =>
    page.getByRole("heading", { level: 1, name, exact: true });

  const navItems = isMobile ? BOTTOM_NAV_ITEMS : NAV_ITEMS;
  await expect(nav.getByRole("link")).toHaveCount(navItems.length);
  for (const { label } of navItems) {
    const link = nav.getByRole("link", { name: label });
    await link.click();
    await expect(heading(label)).toBeVisible();
    await expect(link).toHaveAttribute("aria-current", "page");
  }

  if (isMobile) {
    for (const { label } of PROFILE_MENU_ITEMS) {
      await page.getByRole("button", { name: "Меню профиля" }).click();
      await page.getByRole("menuitem", { name: label }).click();
      await expect(heading(label)).toBeVisible();
    }
  }
});

test("theme switches and survives a reload", async ({ page, isMobile }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  if (isMobile) {
    await page.getByRole("button", { name: "Меню профиля" }).click();
  }
  const role = isMobile ? "menuitem" : "button";
  const html = page.locator("html");

  await page.getByRole(role, { name: "Тема системы" }).click();
  await expect(html).toHaveClass(/\blight\b/);
  await page.getByRole(role, { name: "Светлая тема" }).click();
  await expect(html).toHaveClass(/\bdark\b/);

  await page.reload();
  await expect(html).toHaveClass(/\bdark\b/);
});

test("sections fit the screen width", async ({ page }) => {
  for (const { href } of NAV_ITEMS) {
    await page.goto(href);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow, `horizontal overflow on ${href}`).toBe(0);
  }
});
