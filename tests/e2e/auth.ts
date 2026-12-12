import { expect, type Page } from "@playwright/test";
import { z } from "zod";

export const TEST_OWNER = "owner@mytodo.test";
export const STORAGE_STATE = "playwright/.auth/owner.json";

const searchSchema = z.object({
  messages: z.array(z.object({ ID: z.string() })),
});
const messageSchema = z.object({ HTML: z.string() });

async function listMail(to: string) {
  const query = encodeURIComponent(`to:${to}`);
  const response = await fetch(
    `${process.env.E2E_MAILPIT_URL}/api/v1/search?query=${query}`,
  );
  return searchSchema.parse(await response.json()).messages;
}

/** Submits the login form and returns the link and the code from the new email. */
export async function requestEmail(page: Page, email: string) {
  const seen = new Set((await listMail(email)).map(({ ID }) => ID));
  await page.goto("/login");
  await page.getByLabel("Почта").fill(email);
  // Supabase sends one email per second to an address; tests can be faster.
  await expect(async () => {
    await page.getByRole("button", { name: "Получить ссылку" }).click();
    await expect(page.getByLabel("Код из письма")).toBeVisible({
      timeout: 1500,
    });
  }).toPass();

  let id: string | undefined;
  await expect
    .poll(async () => {
      id = (await listMail(email)).find(({ ID }) => !seen.has(ID))?.ID;
      return id;
    })
    .toBeTruthy();
  const response = await fetch(
    `${process.env.E2E_MAILPIT_URL}/api/v1/message/${id}`,
  );
  const { HTML } = messageSchema.parse(await response.json());
  const link = /href="([^"]+)"/.exec(HTML)?.[1]?.replaceAll("&amp;", "&");
  const code = /\b(\d{6})\b(?=<\/strong>)/.exec(HTML)?.[1];
  if (!link || !code) throw new Error("No link or code in the email");
  return { link, code };
}

export async function expectHome(page: Page) {
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Главная" }),
  ).toBeVisible();
}
