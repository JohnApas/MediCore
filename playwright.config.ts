import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright configuration for MediCore E2E regression tests.
 *
 * Prerequisites:
 *   - `docker compose up -d` (PostgreSQL)
 *   - `npm run db:migrate`
 *   - `npm run dev:api` (API on port 3000)
 *   - `npm run dev` (Vite on port 5173)
 *
 * Run all tests:
 *   npx playwright test
 *
 * Run patient module tests:
 *   npx playwright test playwright-tests/patients/
 */
export default defineConfig({
  testDir: "./playwright-tests",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [["html", { open: "never" }], ["list"]],
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: undefined,
  expect: {
    timeout: 10000,
  },
  timeout: 60000,
});
