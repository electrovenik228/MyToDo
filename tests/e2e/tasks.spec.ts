import { randomUUID } from "node:crypto";
import {
  expect,
  test,
  type CDPSession,
  type Locator,
  type Page,
} from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../lib/database.types";
import { addDays, today, weekStart } from "../../lib/dates";
import { TEST_OWNER } from "./auth";

const url = process.env.E2E_SUPABASE_URL;
const key = process.env.E2E_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Run through playwright.config.ts");
const admin = createClient<Database>(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let ownerId: string;
/** Tests share one account and run in parallel: each works with its own names. */
let tag: string;

test.beforeAll(async () => {
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const owner = data.users.find(({ email }) => email === TEST_OWNER);
  if (!owner) throw new Error("The setup project signs the owner in first");
  ownerId = owner.id;
});

test.beforeEach(() => {
  tag = randomUUID().slice(0, 8);
});

test.afterEach(async () => {
  await admin.from("tasks").delete().like("title", `%${tag}%`).throwOnError();
  await admin
    .from("task_series")
    .delete()
    .like("title", `%${tag}%`)
    .throwOnError();
  await admin
    .from("projects")
    .delete()
    .like("title", `%${tag}%`)
    .throwOnError();
});

const row = (page: Page, title: string): Locator =>
  page.locator(`[data-testid="task-row"][data-task-title="${title}"]`);

const tasksNamed = async (title: string) => {
  const { data } = await admin
    .from("tasks")
    .select("due_date, due_time, priority, project_id, status, series_id")
    .eq("title", title)
    .order("due_date")
    .throwOnError();
  return data;
};

async function touch(page: Page): Promise<CDPSession> {
  return page.context().newCDPSession(page);
}

/** A quick finger move across the row: right is done, left is move. */
async function swipe(page: Page, target: Locator, dx: number) {
  const box = await target.boundingBox();
  if (!box) throw new Error("no row");
  const cdp = await touch(page);
  const y = box.y + box.height / 2;
  const x = box.x + box.width / 2 - dx / 2;
  const send = (type: "touchStart" | "touchMove" | "touchEnd", px?: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: px === undefined ? [] : [{ x: px, y }],
    });
  await send("touchStart", x);
  for (let i = 1; i <= 8; i++) await send("touchMove", x + (dx * i) / 8);
  await send("touchEnd");
}

/** Long press on `from`, then drag to the middle of `to`. */
async function longPressDrag(page: Page, from: Locator, to: Locator) {
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error("no boxes");
  const cdp = await touch(page);
  const start = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
  const end = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  const send = (
    type: "touchStart" | "touchMove" | "touchEnd",
    point?: { x: number; y: number },
  ) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: point ? [point] : [],
    });
  await send("touchStart", start);
  await page.waitForTimeout(400);
  for (let i = 1; i <= 12; i++) {
    await send("touchMove", {
      x: start.x + ((end.x - start.x) * i) / 12,
      y: start.y + ((end.y - start.y) * i) / 12,
    });
  }
  await send("touchEnd");
}

async function openQuickAdd(page: Page) {
  await page.getByRole("button", { name: "Добавить", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Задача" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  return page.getByLabel("Новая задача");
}

test.describe("on a phone", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(!isMobile, "swipes and day tabs are the phone layout");
  });

  test("quick add → Сегодня → swipe done with undo", async ({ page }) => {
    const projectTitle = `Проект${tag}`;
    const { data: project } = await admin
      .from("projects")
      .insert({ title: projectTitle, user_id: ownerId, status: "in_progress" })
      .select("id")
      .single()
      .throwOnError();
    const title = `Созвон ${tag}`;

    await page.goto("/tasks");
    const input = await openQuickAdd(page);
    await input.fill(`${title} сегодня 14:00 #проект${tag} !1`);
    const preview = page.getByTestId("quick-add-preview");
    await expect(preview).toContainText("Сегодня");
    await expect(preview).toContainText("14:00");
    await expect(preview).toContainText(projectTitle);
    await expect(preview).toContainText("P1");
    await page
      .getByRole("button", { name: "Добавить", exact: true })
      .last()
      .click();
    await expect(page.getByText("Задача добавлена на сегодня")).toBeVisible();

    // The sheet closes first: a swipe under it would hit the overlay.
    await expect(page.getByRole("dialog")).toBeHidden();
    const added = row(page, title);
    await expect(added).toBeVisible();
    await expect(added).toContainText("14:00");
    await expect(added).toContainText(projectTitle);
    expect(await tasksNamed(title)).toEqual([
      {
        due_date: today(),
        due_time: "14:00:00",
        priority: 1,
        project_id: project.id,
        status: "todo",
        series_id: null,
      },
    ]);

    const checkbox = added.getByRole("checkbox");
    await swipe(page, added, 160);
    await expect(checkbox).toHaveAttribute("aria-checked", "true");
    await expect
      .poll(async () => (await tasksNamed(title))[0]?.status)
      .toBe("done");
    await page.getByRole("button", { name: "Отменить" }).click();
    await expect(checkbox).toHaveAttribute("aria-checked", "false");
    await expect
      .poll(async () => (await tasksNamed(title))[0]?.status)
      .toBe("todo");
  });

  test("swipe left opens the move sheet", async ({ page }) => {
    const title = `Сдвиг ${tag}`;
    await admin
      .from("tasks")
      .insert({ title, user_id: ownerId, due_date: today() })
      .throwOnError();
    await page.goto("/tasks");
    await swipe(page, row(page, title), -160);
    await page.getByRole("button", { name: "Завтра" }).click();
    await expect(page.getByText(/^Перенесено на /)).toBeVisible();
    await expect
      .poll(async () => (await tasksNamed(title))[0]?.due_date)
      .toBe(addDays(today(), 1));
    await expect(row(page, title)).toBeHidden();
  });

  test("a recurring task creates its next occurrence once", async ({
    page,
  }) => {
    const title = `Зарядка ${tag}`;
    const { data: series } = await admin
      .from("task_series")
      .insert({ title, user_id: ownerId, recurrence: { freq: "daily" } })
      .select("id")
      .single()
      .throwOnError();
    await admin
      .from("tasks")
      .insert({
        title,
        user_id: ownerId,
        due_date: today(),
        series_id: series.id,
      })
      .throwOnError();
    const tomorrow = addDays(today(), 1);

    await page.goto("/tasks");
    const current = row(page, title);
    await expect(current.getByLabel("Повторяется")).toBeVisible();
    await swipe(page, current, 160);
    await expect(page.getByText(/^Готово\. Следующая/)).toBeVisible();
    await expect
      .poll(async () => (await tasksNamed(title)).map((t) => t.due_date))
      .toEqual([today(), tomorrow]);

    // Undone with the checkbox and done again: still one next occurrence.
    const checkbox = current.getByRole("checkbox");
    await checkbox.click();
    await expect
      .poll(async () => (await tasksNamed(title)).map((t) => t.status))
      .toEqual(["todo"]);
    await checkbox.click();
    await expect
      .poll(async () => (await tasksNamed(title)).map((t) => t.status))
      .toEqual(["done", "todo"]);
    expect((await tasksNamed(title)).map((t) => t.due_date)).toEqual([
      today(),
      tomorrow,
    ]);
  });

  test("a long press drags a task onto another day in Неделя", async ({
    page,
  }) => {
    const title = `Перенос ${tag}`;
    const day = today();
    // Another day of the same week.
    const target = day === weekStart(day) ? addDays(day, 1) : addDays(day, -1);
    await admin
      .from("tasks")
      .insert({ title, user_id: ownerId, due_date: day })
      .throwOnError();

    await page.goto(`/tasks?view=week&d=${day}`);
    const task = row(page, title);
    await expect(task).toBeVisible();
    await longPressDrag(page, task, page.getByTestId(`week-tab-${target}`));
    await expect(page.getByText(/^Перенесено на /)).toBeVisible();
    // A drag is not also a swipe: no move sheet, not done.
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect
      .poll(async () => (await tasksNamed(title))[0])
      .toMatchObject({
        due_date: target,
        status: "todo",
      });
    await expect(task).toBeHidden();
    await page.getByTestId(`week-tab-${target}`).click();
    await expect(page).toHaveURL(new RegExp(`d=${target}`));
    await expect(row(page, title)).toBeVisible();
  });

  test("overdue moves to today with undo", async ({ page }) => {
    const titles = [`Старое ${tag}`, `Очень старое ${tag}`];
    const days = [addDays(today(), -1), addDays(today(), -5)];
    await admin
      .from("tasks")
      .insert(
        titles.map((title, i) => ({
          title,
          user_id: ownerId,
          due_date: days[i],
        })),
      )
      .throwOnError();
    await page.goto("/tasks");
    await expect(row(page, titles[1]!)).toBeVisible();
    await page.getByRole("button", { name: "Всё на сегодня" }).click();
    for (const title of titles) {
      await expect
        .poll(async () => (await tasksNamed(title))[0]?.due_date)
        .toBe(today());
    }
    await page.getByRole("button", { name: "Отменить" }).click();
    for (const [i, title] of titles.entries()) {
      await expect
        .poll(async () => (await tasksNamed(title))[0]?.due_date)
        .toBe(days[i]);
    }
  });
});

test.describe("late evening on a device in another time zone", () => {
  // At 23:30 in Bishkek it is already the next morning in Auckland.
  test.use({ timezoneId: "Pacific/Auckland" });

  test("«сегодня» at 23:30 lands on that Bishkek day", async ({ page }) => {
    // The last 23:30 in Bishkek that has passed: a clock behind the real one
    // keeps the session valid.
    const now = new Date();
    let lateEvening = new Date(`${today(now)}T17:30:00Z`);
    if (lateEvening > now)
      lateEvening = new Date(lateEvening.getTime() - 864e5);
    const bishkekDay = today(lateEvening);
    await page.clock.setFixedTime(lateEvening);

    const title = `Поздно ${tag}`;
    await page.goto("/tasks");
    const input = await openQuickAdd(page);
    await input.fill(`${title} сегодня`);
    await expect(page.getByTestId("quick-add-preview")).toContainText(
      "Сегодня",
    );
    await input.press("Enter");
    await expect(page.getByText("Задача добавлена на сегодня")).toBeVisible();
    expect((await tasksNamed(title))[0]?.due_date).toBe(bishkekDay);
    // The device's own calendar is already on the next day.
    expect(
      await page.evaluate(() => new Date().toLocaleDateString("sv-SE")),
    ).toBe(addDays(bishkekDay, 1));
  });
});

test("the project's tab adds tasks to the project", async ({ page }) => {
  const projectTitle = `Тема ${tag}`;
  const { data: project } = await admin
    .from("projects")
    .insert({ title: projectTitle, user_id: ownerId })
    .select("id")
    .single()
    .throwOnError();
  const title = `Макет ${tag}`;
  await page.goto(`/projects/${project.id}`);
  await page.getByRole("tab", { name: "Задачи" }).click();
  await expect(page.getByTestId("quick-add-preview").first()).toBeVisible();
  const input = page.getByLabel("Новая задача");
  await input.fill(`${title} завтра`);
  await expect(page.getByTestId("quick-add-preview")).toContainText(
    projectTitle,
  );
  await input.press("Enter");
  await expect(row(page, title)).toBeVisible();
  await expect(page.getByText("Выполнено 0 из 1")).toBeVisible();
  expect((await tasksNamed(title))[0]).toMatchObject({
    project_id: project.id,
    due_date: addDays(today(), 1),
  });
});

test("Главная shows today's tasks and the month goal", async ({ page }) => {
  const title = `Главное ${tag}`;
  await admin
    .from("tasks")
    .insert({ title, user_id: ownerId, due_date: today() })
    .throwOnError();
  const goal = `Цель ${tag}`;
  const { data } = await admin
    .from("goals")
    .insert({
      user_id: ownerId,
      title: goal,
      period: "month",
      period_start: `${today().slice(0, 7)}-01`,
      target_value: 4,
      current_value: 1,
      unit: "проекта",
    })
    .select("id")
    .single()
    .throwOnError();
  try {
    await page.goto("/");
    await expect(page.getByText(goal)).toBeVisible();
    await expect(page.getByText("1 из 4 проекта").first()).toBeVisible();
    await expect(row(page, title)).toBeVisible();
  } finally {
    await admin.from("goals").delete().eq("id", data.id).throwOnError();
  }
});
