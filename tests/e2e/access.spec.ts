import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { NAV_ITEMS } from "../../components/layout/nav-items";

test.use({ storageState: { cookies: [], origins: [] } });

test("every section sends a guest to /login", async ({ page }) => {
  for (const { href } of NAV_ITEMS) {
    await page.goto(href);
    await expect(page).toHaveURL("/login");
  }
  await expect(
    page.getByRole("heading", { level: 1, name: "Вход в MyToDo" }),
  ).toBeVisible();
});

test("another email gets a refusal instead of a link", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Почта").fill("stranger@mytodo.test");
  await page.getByRole("button", { name: "Получить ссылку" }).click();
  await expect(page.getByText("Этому адресу вход закрыт.")).toBeVisible();
  await expect(page.getByLabel("Код из письма")).toBeHidden();
});

test("a valid link of another user does not sign in", async ({ page }) => {
  // Signed up around our form, straight through the Supabase API.
  const admin = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: `${randomUUID()}@mytodo.test`,
  });
  if (error) throw error;

  await page.goto(
    `/auth/callback?token_hash=${data.properties.hashed_token}&type=email`,
  );
  await expect(page.getByText("Этому адресу вход закрыт.")).toBeVisible();
  const cookies = await page.context().cookies();
  expect(cookies.filter(({ name }) => name.includes("auth-token"))).toEqual([]);
  await page.goto("/");
  await expect(page).toHaveURL("/login");

  await admin.auth.admin.deleteUser(data.user.id);
});

test("login page fits the screen width", async ({ page }) => {
  await page.goto("/login");
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("an email typed before the page has loaded is kept", async ({ page }) => {
  // Types into the field the moment it appears, while the page is still streaming.
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const input = document.querySelector<HTMLInputElement>("#email");
      if (!input) return;
      observer.disconnect();
      input.value = "early@mytodo.test";
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  // And the scripts come late, as on a slow network.
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await page.goto("/login?error=bad_link");
  const email = page.getByLabel("Почта");
  await expect(page.getByText("Ссылка не сработала")).toBeVisible();
  await expect(email).toHaveValue("early@mytodo.test");

  // The answer to the form shows that the page is hydrated by now.
  await page.getByRole("button", { name: "Получить ссылку" }).click();
  await expect(page.getByText("Этому адресу вход закрыт.")).toBeVisible();
  await expect(email).toHaveValue("early@mytodo.test");
  await expect(page.getByText("Ссылка не сработала")).toBeHidden();
});
