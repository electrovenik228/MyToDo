import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database, TablesInsert } from "../../lib/database.types";
import { addDays, today } from "../../lib/dates";
import { TEST_OWNER } from "./auth";

const url = process.env.E2E_SUPABASE_URL;
const key = process.env.E2E_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Run through playwright.config.ts");
const admin = createClient<Database>(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// One at a time: the empty state needs the account without any habits.
test.describe.configure({ mode: "serial" });

let ownerId: string;
let tag: string;

const clearHabits = () =>
  admin.from("habits").delete().eq("user_id", ownerId).throwOnError();

test.beforeAll(async () => {
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const owner = data.users.find(({ email }) => email === TEST_OWNER);
  if (!owner) throw new Error("The setup project signs the owner in first");
  ownerId = owner.id;
});

test.beforeEach(async ({ isMobile }) => {
  test.skip(!isMobile, "one main scenario at 360 px");
  tag = randomUUID().slice(0, 8);
  await clearHabits();
});

test.afterEach(async ({ isMobile }) => {
  if (isMobile) await clearHabits();
});

async function createHabit(
  fields: Partial<TablesInsert<"habits">> = {},
  logs: Record<string, number> = {},
) {
  const title = `Отжимания ${tag}`;
  const { data } = await admin
    .from("habits")
    .insert({
      user_id: ownerId,
      title,
      kind: "count",
      target_min: 10,
      unit: "раз",
      ...fields,
    })
    .select("id")
    .single()
    .throwOnError();
  const rows = Object.entries(logs).map(([log_date, value]) => ({
    user_id: ownerId,
    habit_id: data.id,
    log_date,
    value,
  }));
  if (rows.length > 0) {
    await admin.from("habit_logs").insert(rows).throwOnError();
  }
  return { id: data.id, title };
}

const savedValue = async (day = today()) => {
  const { data } = await admin
    .from("habit_logs")
    .select("value")
    .eq("user_id", ownerId)
    .eq("log_date", day)
    .throwOnError();
  return data.map(({ value }) => value);
};

const row = (page: Page, title: string) =>
  page.locator(`[data-testid="habit-row"][data-habit-title="${title}"]`);

test("create → one tap done → streak → undo → backdate yesterday", async ({
  page,
}) => {
  const title = `Зарядка ${tag}`;
  await page.goto("/routine");
  await page.getByRole("button", { name: "Новая привычка" }).click();
  await page.getByLabel("Название").fill(title);
  await page.getByRole("button", { name: "Сохранить" }).click();

  const habit = row(page, title);
  const check = habit.getByRole("checkbox");
  const streak = habit.getByTestId("habit-streak");
  const progress = page.getByTestId("routine-progress");
  await expect(check).toHaveAttribute("aria-checked", "false");
  await expect(streak).toBeHidden();
  await expect(progress).toHaveText("0 из 1");

  await check.tap();
  await expect(check).toHaveAttribute("aria-checked", "true");
  await expect(streak).toContainText("1");
  await expect(progress).toHaveText("1 из 1");
  await expect.poll(() => savedValue()).toEqual([1]);

  await check.tap();
  await expect(check).toHaveAttribute("aria-checked", "false");
  await expect(streak).toBeHidden();
  await expect.poll(() => savedValue()).toEqual([0]);

  await check.tap();
  await expect(streak).toContainText("1");
  await page.getByRole("link", { name: "Предыдущий день" }).tap();
  await expect(page.getByRole("heading", { name: "Вчера" })).toBeVisible();
  await expect(check).toHaveAttribute("aria-checked", "false");
  await check.tap();
  await expect(streak).toContainText("2");
  const yesterday = addDays(today(), -1);
  await expect.poll(() => savedValue(yesterday)).toEqual([1]);

  await page.reload();
  await expect(streak).toContainText("2");
  // Seven days back is the end.
  await page.goto(`/routine?d=${addDays(today(), -7)}`);
  await expect(check).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Предыдущий день" }),
  ).toBeHidden();
});

test("fast + taps neither lose nor double a value", async ({ page }) => {
  const { title } = await createHabit();
  // Every save is slower than the taps.
  await page.route("**/rest/v1/habit_logs*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.continue();
  });
  await page.goto("/routine");
  const habit = row(page, title);
  const value = habit.getByTestId("habit-value");
  const plus = habit.getByRole("button", { name: /^Больше/ });
  await expect(value).toContainText("0 из 10 раз");
  await plus.evaluate((button: HTMLButtonElement) => {
    for (let i = 0; i < 12; i++) button.click();
  });
  for (let i = 0; i < 5; i++) await plus.tap();
  await expect(value).toContainText("17 из");
  await expect.poll(() => savedValue()).toEqual([17]);
  await page.reload();
  await expect(value).toContainText("17 из");
});

test("the check button undoes to the previous value, typing works", async ({
  page,
}) => {
  const { title } = await createHabit({}, { [today()]: 4 });
  await page.goto("/routine");
  const habit = row(page, title);
  const value = habit.getByTestId("habit-value");
  await expect(value).toContainText("4 из");
  await habit.getByRole("checkbox").tap();
  await expect(value).toContainText("10 из");
  await expect.poll(() => savedValue()).toEqual([10]);
  await page.getByRole("button", { name: "Отменить" }).click();
  await expect(value).toContainText("4 из");
  await expect.poll(() => savedValue()).toEqual([4]);

  await value.tap();
  const input = habit.getByRole("textbox");
  await input.fill("25");
  await input.press("Enter");
  await expect(value).toContainText("25 из");
  await expect.poll(() => savedValue()).toEqual([25]);
});

test("a failed save returns the value", async ({ page }) => {
  const { title } = await createHabit({}, { [today()]: 4 });
  await page.route("**/rest/v1/habit_logs*", (route) => route.abort());
  await page.goto("/routine");
  const habit = row(page, title);
  const value = habit.getByTestId("habit-value");
  await expect(value).toContainText("4 из");
  await habit.getByRole("button", { name: /^Больше/ }).tap();
  await expect(page.getByText("Не получилось отметить")).toBeVisible();
  await expect(value).toContainText("4 из");
  expect(await savedValue()).toEqual([4]);
});

test("a new goal keeps past days, the archive keeps the streak", async ({
  page,
}) => {
  const logs = Object.fromEntries(
    Array.from({ length: 20 }, (_, i) => [addDays(today(), -i - 1), 10]),
  );
  const { id, title } = await createHabit(
    { created_at: `${addDays(today(), -30)}T06:00:00Z` },
    logs,
  );
  await page.goto(`/routine/${id}`);
  const current = page.getByRole("definition").first();
  await expect(current).toContainText("20");
  const overflow = () =>
    page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
  expect(await overflow()).toBe(0);
  await expect(
    page.locator('[data-testid="heatmap"] [title][data-state="done"]'),
  ).toHaveCount(20);

  await page.getByRole("button", { name: "Изменить" }).click();
  await expect(page.getByRole("button", { name: "Да / нет" })).toBeDisabled();
  await page.getByLabel("Цель на день").fill("50");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("50 раз · каждый день")).toBeVisible();
  await expect(current).toContainText("20");

  await page.getByRole("button", { name: "В архив" }).click();
  await page.getByRole("link", { name: "Архив" }).click();
  await page.getByRole("link", { name: title }).click();
  await page.getByRole("button", { name: "Вернуть из архива" }).click();
  await expect(page.getByRole("button", { name: "В архив" })).toBeVisible();
  await expect(current).toContainText("20");
});

test("examples from the empty state, ticked on Главная", async ({ page }) => {
  await page.goto("/routine");
  await page.getByRole("button", { name: "Добавить примеры" }).click();
  await expect(row(page, "Отжимания")).toContainText("из 10 раз");
  await expect(row(page, "Английский")).toContainText("из 60–120 мин");

  await page.goto("/");
  const block = page.getByRole("region", { name: "Рутина" });
  const english = row(page, "Английский");
  await expect(block.getByTestId("routine-progress")).toHaveText("0 из 2");
  const plus = english.getByRole("button", { name: /^Больше/ });
  for (let i = 0; i < 3; i++) await plus.tap();
  await expect(english.getByTestId("habit-value")).toContainText("45 из");
  await expect(block.getByTestId("routine-progress")).toHaveText("0 из 2");
  await plus.tap();
  await expect(block.getByTestId("routine-progress")).toHaveText("1 из 2");
  await expect.poll(() => savedValue()).toEqual([60]);
});
