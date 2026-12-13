import { createHash, randomUUID } from "node:crypto";
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database, TablesInsert } from "../../lib/database.types";
import { signBody } from "../../lib/github/webhook";
import { TEST_OWNER } from "./auth";

// The real GitHub is never called: playwright.config.ts points the app at a mock.
const url = process.env.E2E_SUPABASE_URL;
const key = process.env.E2E_SERVICE_ROLE_KEY;
const mock = process.env.E2E_GITHUB_MOCK_URL;
const secret = process.env.E2E_GITHUB_WEBHOOK_SECRET;
if (!url || !key || !mock || !secret) {
  throw new Error("Run through playwright.config.ts");
}
const admin = createClient<Database>(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Phone and desktop share the server code; the layout of the card is covered by both.
test.skip(({ isMobile }) => isMobile, "GitHub flows run on desktop");

let ownerId: string;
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
  row: Omit<TablesInsert<"projects">, "user_id" | "title"> & { title: string },
) {
  const { data } = await admin
    .from("projects")
    .insert({
      status: "in_progress",
      ...row,
      title: `${row.title} ${tag}`,
      user_id: ownerId,
    })
    .select("id")
    .single()
    .throwOnError();
  return data.id;
}

const card = (page: Page, title: string) =>
  page.getByRole("article").filter({ hasText: `${title} ${tag}` });

const commitList = (page: Page) =>
  page.getByRole("region", { name: "Последние коммиты" }).getByRole("link");

async function mockCalls(request: APIRequestContext, repo: string) {
  const response = await request.get(`${mock}/__control/calls?repo=${repo}`);
  return (await response.json()) as { method: string; path: string }[];
}

function pushBody(repo: string, branch: string, message: string) {
  const sha = createHash("sha1").update(message).digest("hex");
  return JSON.stringify({
    ref: `refs/heads/${branch}`,
    deleted: false,
    repository: { full_name: repo, default_branch: "main" },
    commits: [
      {
        id: sha,
        message: `${message}\n\nподробности`,
        timestamp: new Date().toISOString(),
        url: `https://github.com/${repo}/commit/${sha}`,
        author: { name: "Пушер", email: "push@example.com" },
      },
    ],
  });
}

function sendWebhook(
  request: APIRequestContext,
  event: string,
  body: string,
  signature: string | null = signBody(body, secret!),
) {
  return request.post("/api/github/webhook", {
    data: body,
    headers: {
      "content-type": "application/json",
      "x-github-event": event,
      ...(signature && { "x-hub-signature-256": signature }),
    },
  });
}

test("the form checks the repository, then the project syncs", async ({
  page,
  request,
}) => {
  const id = await seed({ title: "Гит" });
  const repo = `e2e/site-${tag}`;
  await page.goto(`/projects/${id}`);
  await page.getByRole("button", { name: "Изменить" }).click();
  const form = page.getByRole("dialog");

  await form.getByLabel("GitHub").fill(`https://github.com/e2e/missing-${tag}`);
  await form.getByRole("button", { name: "Сохранить" }).click();
  await expect(
    form.getByText("Репозиторий не найден или у токена нет к нему доступа"),
  ).toBeVisible();

  await form.getByLabel("GitHub").fill(repo);
  await form.getByLabel("Ветка").fill("nope");
  await form.getByRole("button", { name: "Сохранить" }).click();
  await expect(form.getByText("Ветки «nope» нет в репозитории")).toBeVisible();

  await form.getByLabel("Ветка").fill("");
  await form.getByRole("button", { name: "Сохранить" }).click();
  await expect(form).toBeHidden();
  // APP_URL is localhost here: the webhook is left alone and the steps are shown.
  await expect(page.getByText("Вебхук не создан. Как добавить")).toBeVisible();
  await page.getByRole("button", { name: "Открыть" }).click();
  await expect(page).toHaveURL(`/projects/${id}?tab=github`);

  await expect(commitList(page)).toHaveCount(10);
  await expect(commitList(page).first()).toContainText("Коммит 12");
  await expect(commitList(page).first()).toContainText("Тестер · 2 ч назад");
  await expect(commitList(page).first()).toHaveAttribute(
    "href",
    new RegExp(`^https://github\\.com/${repo}/commit/[0-9a-f]{40}$`),
  );
  await expect(page.getByText("ветка по умолчанию")).toBeVisible();
  const steps = page.getByRole("region", { name: "Вебхук не создан" });
  await expect(steps).toContainText("/api/github/webhook");
  await expect(steps).not.toContainText(secret);

  // The safety guard: no webhook request reached "GitHub".
  const calls = await mockCalls(request, repo);
  expect(calls.length).toBeGreaterThan(0);
  expect(calls.filter(({ path }) => path.startsWith("/hooks"))).toEqual([]);

  await page.goto(`/projects?q=${tag}`);
  const gitCard = card(page, "Гит");
  await expect(gitCard).toContainText("Коммит 12");
  await expect(gitCard).toContainText("Тестер · 2 ч назад");
});

test("a signed push reaches the card without a reload", async ({
  page,
  request,
}) => {
  const repo = `e2e/push-${tag}`;
  const id = await seed({ title: "Пуш", github_repo: repo });
  await page.goto(`/projects?q=${tag}`);
  await expect(card(page, "Пуш")).toBeVisible();

  // No signature, a wrong one, a wrong secret: 401 and nothing saved.
  const body = pushBody(repo, "main", `Новый коммит ${tag}`);
  expect((await sendWebhook(request, "push", body, null)).status()).toBe(401);
  expect(
    (
      await sendWebhook(request, "push", body, "sha256=" + "0".repeat(64))
    ).status(),
  ).toBe(401);
  expect(
    (
      await sendWebhook(request, "push", body, signBody(body, "wrong"))
    ).status(),
  ).toBe(401);

  const ping = JSON.stringify({ zen: "hi", hook_id: 1 });
  expect((await sendWebhook(request, "ping", ping)).status()).toBe(200);

  // Another branch is ignored.
  const dev = pushBody(repo, "dev", `Ветка dev ${tag}`);
  expect((await sendWebhook(request, "push", dev)).status()).toBe(200);
  const { data: none } = await admin
    .from("project_commits")
    .select("sha")
    .eq("project_id", id)
    .throwOnError();
  expect(none).toEqual([]);

  // Case of the name does not matter, as on GitHub.
  const pushed = await sendWebhook(
    request,
    "push",
    body.replace(repo, repo.toUpperCase()),
  );
  expect(pushed.status()).toBe(200);
  // The board asks every 15 s: well within the 30 s of SPEC section 11.
  await expect(card(page, "Пуш")).toContainText(`Новый коммит ${tag}`, {
    timeout: 20_000,
  });
  await expect(card(page, "Пуш")).toContainText("Пушер · только что");
});

test("«Обновить» brings new commits", async ({ page, request }) => {
  const repo = `e2e/refresh-${tag}`;
  const id = await seed({ title: "Обновить", github_repo: repo });
  await page.goto(`/projects/${id}?tab=github`);
  await expect(page.getByText("Коммитов пока нет.")).toBeVisible();
  await expect(page.getByText("Ещё не обновлялось")).toBeVisible();

  const refresh = page.getByRole("button", { name: "Обновить" });
  await refresh.click();
  await expect(page.getByText("Коммиты обновлены")).toBeVisible();
  await expect(commitList(page)).toHaveCount(10);
  await expect(page.getByText("Обновлено только что")).toBeVisible();

  await request.post(`${mock}/__control/commits`, {
    data: { repo, message: `Свежий ${tag}` },
  });
  await refresh.click();
  await expect(commitList(page).first()).toContainText(`Свежий ${tag}`);
  await expect(commitList(page)).toHaveCount(10);
});

test("GitHub errors are text and the page keeps working", async ({ page }) => {
  const id = await seed({
    title: "Ошибка",
    github_repo: `e2e/missing-${tag}`,
  });
  await page.goto(`/projects?q=${tag}`);
  await expect(card(page, "Ошибка")).toBeVisible();
  // Nothing synced yet: the card stays quiet.
  await expect(card(page, "Ошибка")).not.toContainText("Репозиторий");

  await page.goto(`/projects/${id}?tab=github`);
  await page.getByRole("button", { name: "Обновить" }).click();
  const text = "Репозиторий не найден или у токена нет к нему доступа";
  await expect(page.getByRole("tabpanel").getByText(text)).toBeVisible();
  // The rest of the page still works.
  await page.getByRole("tab", { name: "Описание" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ошибка");

  await page.goto(`/projects?q=${tag}`);
  await expect(card(page, "Ошибка")).toContainText(text);

  await admin
    .from("projects")
    .update({ github_error: "rate_limited" })
    .eq("id", id)
    .throwOnError();
  await page.reload();
  await expect(card(page, "Ошибка")).toContainText(
    "GitHub ограничил запросы, попробуй позже",
  );
});
