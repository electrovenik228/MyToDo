import { randomUUID } from "node:crypto";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database, TablesInsert } from "../../lib/database.types";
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
  await admin.from("projects").delete().like("title", `%${tag}`).throwOnError();
});

async function seed(
  rows: Omit<TablesInsert<"projects">, "user_id">[],
): Promise<string[]> {
  const ids = [];
  for (const row of rows) {
    const { data } = await admin
      .from("projects")
      .insert({ ...row, title: `${row.title} ${tag}`, user_id: ownerId })
      .select("id")
      .single()
      .throwOnError();
    ids.push(data.id);
  }
  return ids;
}

const card = (page: Page, title: string) =>
  page.getByRole("article").filter({ hasText: `${title} ${tag}` });

/** Titles of this test's cards from top to bottom. */
const order = (within: Page | Locator) =>
  within
    .getByRole("article")
    .filter({ hasText: tag })
    .getByRole("heading")
    .evaluateAll(
      (headings, suffix) =>
        headings.map((item) => item.textContent?.replace(` ${suffix}`, "")),
      tag,
    );

const openTab = (page: Page, name: string) =>
  page
    .getByRole("group", { name: "Статус" })
    .getByRole("button", { name })
    .click();

async function moveTo(page: Page, title: string, status: string) {
  await card(page, title).getByRole("button", { name: "Действия" }).click();
  await page.getByRole("menuitem", { name: status }).click();
}

test.describe("phone", () => {
  test.skip(({ isMobile }) => !isMobile, "tabs exist only on a phone");

  test("create, move, see the history, archive, restore", async ({ page }) => {
    const title = `Сайт ${tag}`;
    await page.goto("/projects");
    await page.getByRole("button", { name: "Добавить", exact: true }).click();
    const form = page.getByRole("dialog");
    await expect(form.getByLabel("Название")).toBeFocused();
    await form.getByLabel("Название").fill(title);
    await page.keyboard.press("Enter");
    await expect(form).toBeHidden();
    await expect(card(page, "Сайт")).toBeVisible();

    await moveTo(page, "Сайт", "В процессе");
    await expect(card(page, "Сайт")).toBeHidden();
    await openTab(page, "В процессе");
    await expect(card(page, "Сайт")).toBeVisible();
    await page.reload();
    await expect(card(page, "Сайт")).toBeVisible();

    await card(page, "Сайт").getByRole("link", { name: title }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    const history = page.getByRole("region", { name: "История статусов" });
    await expect(history.getByText("Создан в «Идеи»")).toBeVisible();
    await expect(history.getByText("Идеи → В процессе")).toBeVisible();

    await page.getByRole("button", { name: "Ещё действия" }).click();
    await page.getByRole("menuitem", { name: "В архив" }).click();
    await expect(history.getByText("В процессе → Архив")).toBeVisible();

    await page.goto("/projects?status=in_progress");
    await expect(page.getByRole("group", { name: "Статус" })).toBeVisible();
    await expect(card(page, "Сайт")).toBeHidden();
    await page.getByRole("link", { name: "Архив" }).click();
    await card(page, "Сайт").getByRole("button", { name: "Вернуть" }).click();
    await expect(page.getByText("Проект снова в «В процессе»")).toBeVisible();

    await page.goto("/projects?status=in_progress");
    await expect(card(page, "Сайт")).toBeVisible();
  });

  test("the idea form opens from any screen", async ({ page }) => {
    await page.goto("/tasks");
    await page.getByRole("button", { name: "Добавить", exact: true }).click();
    await expect(page.getByRole("tab", { name: "Расход" })).toBeDisabled();
    await page.getByRole("tab", { name: "Идея проекта" }).click();
    await page.getByRole("button", { name: "Новая идея проекта" }).click();
    await page.getByLabel("Название").fill(`Бот ${tag}`);
    await page.getByRole("button", { name: "Сохранить" }).click();
    await page.getByRole("button", { name: "Открыть" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: `Бот ${tag}` }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Статус: Идеи" }),
    ).toBeVisible();
  });

  test("a failed move returns the card", async ({ page }) => {
    await seed([{ title: "Хрупкий" }]);
    await page.goto("/projects");
    await expect(card(page, "Хрупкий")).toBeVisible();
    let release = () => {};
    const answered = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/rest/v1/projects?*", async (route) => {
      if (route.request().method() !== "PATCH") return route.fallback();
      await answered;
      await route.fulfill({ status: 500, json: { message: "boom" } });
    });

    await moveTo(page, "Хрупкий", "Готово");
    // Gone before the server answers: the update is optimistic.
    await expect(card(page, "Хрупкий")).toBeHidden();
    release();
    await expect(page.getByText("Не получилось переместить")).toBeVisible();
    await expect(card(page, "Хрупкий")).toBeVisible();
  });

  test("a long press reorders cards inside a tab", async ({ page }) => {
    await seed([
      { title: "Первый", position: -3e6, status: "paused" },
      { title: "Второй", position: -2e6, status: "paused" },
    ]);
    await page.goto(`/projects?status=paused&q=${tag}`);
    await expect.poll(() => order(page)).toEqual(["Первый", "Второй"]);

    const from = await card(page, "Первый").boundingBox();
    const to = await card(page, "Второй").boundingBox();
    if (!from || !to) throw new Error("no cards");
    const x = from.x + 60;
    const start = from.y + from.height / 2;
    const end = to.y + to.height - 5;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: y === undefined ? [] : [{ x, y }],
      });
    await touch("touchStart", start);
    await page.waitForTimeout(400);
    for (let i = 1; i <= 10; i++) {
      await touch("touchMove", start + ((end - start) * i) / 10);
    }
    const saved = page.waitForResponse(
      (response) => response.request().method() === "PATCH",
    );
    await touch("touchEnd");
    expect((await saved).ok()).toBe(true);
    await expect.poll(() => order(page)).toEqual(["Второй", "Первый"]);
    await expect(page).toHaveURL(/\/projects\?/);
  });
});

test("dragging between columns is saved", async ({ page, isMobile }) => {
  test.skip(isMobile, "columns exist only on a PC");
  await seed([
    { title: "А", position: -3e6, status: "potential" },
    { title: "Б", position: -2e6, status: "potential" },
    { title: "В", position: -3e6, status: "idea" },
  ]);
  await page.goto(`/projects?q=${tag}`);
  const target = page.getByRole("region", { name: "Потенциальные" });
  await expect.poll(() => order(target)).toEqual(["А", "Б"]);

  const from = await card(page, "В").boundingBox();
  const to = await card(page, "Б").boundingBox();
  if (!from || !to) throw new Error("no cards");
  await page.mouse.move(from.x + 60, from.y + from.height / 2);
  await page.mouse.down();
  // Onto the upper half of "Б": between "А" and "Б".
  await page.mouse.move(to.x + 60, to.y + to.height / 2 - 8, { steps: 20 });
  const saved = page.waitForResponse(
    (response) => response.request().method() === "PATCH",
  );
  await page.mouse.up();
  expect((await saved).ok()).toBe(true);

  await expect.poll(() => order(target)).toEqual(["А", "В", "Б"]);
  // A drop is not a click on the card's link.
  await expect(page).toHaveURL(/\/projects\?/);
  await page.reload();
  await expect.poll(() => order(target)).toEqual(["А", "В", "Б"]);
});

test("filters and search survive a reload", async ({ page }) => {
  await seed([
    { title: "Лендинг", type: "client", priority: "high", tags: [tag, "seo"] },
    { title: "Курс", type: "study", tags: [tag] },
  ]);
  await page.goto("/projects");
  await page.getByRole("searchbox").fill(tag);
  await expect(card(page, "Курс")).toBeVisible();

  await page.getByRole("button", { name: "Фильтры" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Клиентский" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Высокий" }).click();
  await page.getByRole("menuitemcheckbox", { name: tag }).click();
  await page.keyboard.press("Escape");
  await expect(card(page, "Курс")).toBeHidden();
  await expect(card(page, "Лендинг")).toBeVisible();

  await page.reload();
  await expect(card(page, "Лендинг")).toBeVisible();
  await expect(card(page, "Курс")).toBeHidden();
  await expect(page.getByRole("searchbox")).toHaveValue(tag);

  await page.getByRole("button", { name: "Сбросить" }).click();
  await expect(card(page, "Курс")).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveValue("");
  await expect(page).toHaveURL("/projects");
});

test("every field is saved; tasks and money are counted", async ({ page }) => {
  const [id] = await seed([{ title: "Полный", status: "in_progress" }]);
  const { data: categories } = await admin
    .from("categories")
    .select("id, kind")
    .eq("user_id", ownerId)
    .throwOnError();
  const category = (kind: string) => {
    const found = categories.find((item) => item.kind === kind);
    if (!found) throw new Error(`no ${kind} category`);
    return found.id;
  };
  const common = { user_id: ownerId, project_id: id };
  const { data: tasks } = await admin
    .from("tasks")
    .insert([
      { ...common, title: "Макет", status: "done", completed_at: "2026-12-01" },
      { ...common, title: "Вёрстка", status: "todo", completed_at: null },
    ])
    .select("id")
    .throwOnError();
  const { data: money } = await admin
    .from("transactions")
    .insert([
      {
        ...common,
        kind: "income",
        amount: 35_000,
        category_id: category("income"),
        occurred_on: "2026-12-01",
      },
      {
        ...common,
        kind: "expense",
        amount: 4_500,
        category_id: category("expense"),
        occurred_on: "2026-12-02",
      },
    ])
    .select("id")
    .throwOnError();

  try {
    await page.goto(`/projects/${id}`);
    await page.getByRole("button", { name: "Изменить" }).click();
    const form = page.getByRole("dialog");
    await form.getByLabel("Тип").selectOption("Клиентский");
    await form.getByLabel("Приоритет").selectOption("Высокий");
    await form.getByLabel("Клиент").fill("Асан");
    await form.getByLabel("Дедлайн").fill("2026-01-15");
    await form.getByLabel("Кратко").fill("Одна строка");
    await form.getByLabel("Описание").fill("## План\n\n- **первый** шаг");
    await form.getByRole("tab", { name: "Просмотр" }).click();
    await expect(form.getByRole("heading", { name: "План" })).toBeVisible();
    await form.getByLabel("Бюджет").fill("50000");
    await form.getByLabel("Теги").fill("сайт, #seo");
    await form.getByLabel("GitHub").fill("https://github.com/me/site");
    await form.getByRole("button", { name: "Добавить ссылку" }).click();
    await form.getByLabel("Название ссылки 1").fill("Макет в Figma");
    await form.getByLabel("Адрес ссылки 1").fill("не ссылка");
    await form.getByRole("button", { name: "Сохранить" }).click();
    await expect(form.getByText("Проверь ссылку")).toBeVisible();
    await form.getByLabel("Адрес ссылки 1").fill("figma.com/file/1");
    await form.getByRole("radio", { name: "Синий" }).check({ force: true });
    await form.getByRole("button", { name: "Сохранить" }).click();
    await expect(form).toBeHidden();

    await page.reload();
    await expect(page.getByText("Клиентский · Асан")).toBeVisible();
    await expect(page.getByText("Одна строка")).toBeVisible();
    await expect(page.getByText("Бюджет: 50 000 сом")).toBeVisible();
    await expect(page.getByText("Дедлайн просрочен:")).toBeAttached();
    await expect(page.getByRole("heading", { name: "План" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Макет в Figma" }),
    ).toHaveAttribute("href", "https://figma.com/file/1");

    await page.getByRole("tab", { name: "Задачи" }).click();
    await expect(page.getByText("Выполнено 1 из 2")).toBeVisible();
    await page.getByRole("tab", { name: "Деньги" }).click();
    await expect(page.getByTestId("project-total")).toHaveText("30 500 сом");
    await page.getByRole("tab", { name: "GitHub" }).click();
    await expect(page.getByRole("link", { name: "me/site" })).toHaveAttribute(
      "href",
      "https://github.com/me/site",
    );

    await page.goto(`/projects?status=in_progress&q=${tag}`);
    await expect(
      card(page, "Полный").getByRole("progressbar", { name: "Задачи" }),
    ).toHaveAttribute("aria-valuetext", "Выполнено 1 из 2");
    await expect(
      card(page, "Полный").getByRole("link", { name: "GitHub: me/site" }),
    ).toBeVisible();
  } finally {
    // Deleting a project keeps its tasks and money.
    const ids = (rows: { id: string }[]) => rows.map((row) => row.id);
    await admin.from("tasks").delete().in("id", ids(tasks)).throwOnError();
    await admin
      .from("transactions")
      .delete()
      .in("id", ids(money))
      .throwOnError();
  }
});

test("deleting asks first", async ({ page }) => {
  const [id] = await seed([{ title: "Лишний" }]);
  await page.goto(`/projects/${id}`);
  const remove = async (answer: string) => {
    await page.getByRole("button", { name: "Ещё действия" }).click();
    await page.getByRole("menuitem", { name: "Удалить" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: answer })
      .click();
  };
  await remove("Отмена");
  await expect(
    page.getByRole("heading", { level: 1, name: `Лишний ${tag}` }),
  ).toBeVisible();
  await remove("Удалить");
  await expect(page).toHaveURL("/projects");
  await expect(page.getByText("Проект удалён")).toBeVisible();
  await page.goto(`/projects/${id}`);
  await expect(page.getByText("Проект не найден")).toBeVisible();
});
