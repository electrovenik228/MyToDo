import { defineConfig, devices } from "@playwright/test";
import { STORAGE_STATE, TEST_OWNER } from "./tests/e2e/auth";
import { getLocalSupabase } from "./tests/support/local-supabase";

// Not 3000, so e2e can run next to `pnpm dev`.
const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

const GITHUB_MOCK_PORT = 3101;
const GITHUB_MOCK_URL = `http://localhost:${GITHUB_MOCK_PORT}`;

const supabase = getLocalSupabase();
// Also read by the tests themselves.
process.env.E2E_MAILPIT_URL = supabase.MAILPIT_URL;
process.env.E2E_SUPABASE_URL = supabase.API_URL;
process.env.E2E_SERVICE_ROLE_KEY = supabase.SERVICE_ROLE_KEY;
process.env.E2E_GITHUB_MOCK_URL = GITHUB_MOCK_URL;
// Fake values: they win over .env.local, so e2e can never reach the real GitHub.
process.env.E2E_GITHUB_WEBHOOK_SECRET = "e2e-webhook-secret";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  // Browsers, the build and Supabase share the memory of one laptop.
  workers: 2,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    baseURL,
    locale: "ru-RU",
    timezoneId: "Asia/Bishkek",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: "**/*.setup.ts" },
    {
      name: "mobile",
      dependencies: ["setup"],
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 360, height: 800 },
        storageState: STORAGE_STATE,
      },
    },
    {
      name: "desktop",
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], storageState: STORAGE_STATE },
    },
  ],
  webServer: [
    {
      command: "node tests/e2e/github-mock.mts",
      url: `${GITHUB_MOCK_URL}/__control/health`,
      env: { GITHUB_MOCK_PORT: String(GITHUB_MOCK_PORT) },
    },
    {
      command: `pnpm build && pnpm start --port ${PORT}`,
      url: `${baseURL}/login`,
      timeout: 180_000,
      // Real variables win over .env files, so .env.local (production) is not used.
      env: {
        NEXT_PUBLIC_SUPABASE_URL: supabase.API_URL,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: supabase.ANON_KEY,
        SUPABASE_SERVICE_ROLE_KEY: supabase.SERVICE_ROLE_KEY,
        ALLOWED_EMAIL: TEST_OWNER,
        APP_URL: baseURL,
        GITHUB_API_URL: GITHUB_MOCK_URL,
        GITHUB_TOKEN: "e2e-token",
        GITHUB_WEBHOOK_SECRET: process.env.E2E_GITHUB_WEBHOOK_SECRET,
      },
    },
  ],
});
