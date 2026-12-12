import { expect, test, type Page } from "@playwright/test";
import { expectHome, requestEmail, STORAGE_STATE, TEST_OWNER } from "./auth";

// One at a time: a new email cancels the previous link and code.
test.describe.configure({ mode: "serial" });

async function signInWithCode(page: Page) {
  const { code } = await requestEmail(page, TEST_OWNER);
  await page.getByLabel("Код из письма").fill(code);
  await page.getByRole("button", { name: "Войти" }).click();
  await expectHome(page);
}

async function expectSignedOut(page: Page) {
  await expect(page).toHaveURL("/login");
  await page.goto("/");
  await expect(page).toHaveURL("/login");
}

test("wrong code is refused", async ({ page }) => {
  const { code } = await requestEmail(page, TEST_OWNER);
  await page
    .getByLabel("Код из письма")
    .fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page.getByText("Код не подошёл")).toBeVisible();
});

test("owner signs in with the code and signs out in settings", async ({
  page,
}) => {
  await signInWithCode(page);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Выйти" }).click();
  await expectSignedOut(page);
});

test("owner signs out from the profile menu", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signInWithCode(page);
  await page.getByRole("button", { name: "Меню профиля" }).click();
  await page.getByRole("menuitem", { name: "Выйти" }).click();
  await expectSignedOut(page);
});

test("owner signs in with the link", async ({ page, browser }) => {
  const { link } = await requestEmail(page, TEST_OWNER);

  // Another browser, as when the link from a PC is opened on the phone.
  const context = await browser.newContext();
  const other = await context.newPage();
  await other.goto(link);
  await expectHome(other);

  const session = (await context.cookies()).filter(({ name }) =>
    name.includes("auth-token"),
  );
  expect(session.length).toBeGreaterThan(0);
  const days = (session[0].expires - Date.now() / 1000) / 86_400;
  expect(days).toBeGreaterThan(29.9);
  expect(days).toBeLessThanOrEqual(30);

  await other.goto("/login");
  await expectHome(other);
  await context.storageState({ path: STORAGE_STATE });

  await page.goto(link);
  await expect(page.getByText("Ссылка не сработала")).toBeVisible();
});
