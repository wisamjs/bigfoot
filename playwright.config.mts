// The browser checks: npm run smoke, a11y, capture, and screenshots, each a project here
// (docs/adr/0013-playwright-drives-the-browser-checks.md). They run against this checkout's dev
// server and API, started on free ports by webServer when they aren't running (e2e/servers.mts).
import { defineConfig } from "@playwright/test";
import { planServers, stopServersOnSignals } from "./e2e/servers.mts";
import { testSchema } from "./scripts/test-schema.mjs";

const ROOT = process.cwd();
// A full local a11y run takes about 4 minutes, and each CI shard about 3.5 with setup.
const TIME_LIMIT_MS = Number(process.env.CHECK_TIME_LIMIT_MS) > 0 ? Number(process.env.CHECK_TIME_LIMIT_MS) : 5 * 60_000;

// The config loads in the runner first, then in each worker, which takes the runner's choice.
const runner = !process.env.BROWSER_CHECK_SERVERS;
const { base, apiBase } = runner
  ? planServers(ROOT, "http://localhost:3300", "http://localhost:8000")
  : (JSON.parse(process.env.BROWSER_CHECK_SERVERS!) as { base: string; apiBase: string });
process.env.BROWSER_CHECK_SERVERS = JSON.stringify({ base, apiBase });
// Names this run's job seekers (e2e/browser.mts).
process.env.BROWSER_CHECK_RUN ??= Date.now().toString(36);
// scripts/dev-applications.mjs reads it.
process.env.API_URL = apiBase;

if (runner) stopServersOnSignals();

const DESKTOP = { width: 1440, height: 990 };
const A11Y_SHARD = process.env.A11Y_SHARD?.match(/^(\d+)\/(\d+)$/);

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.spec.mts",
  outputDir: ".next/playwright",
  globalTimeout: TIME_LIMIT_MS,
  globalSetup: "./e2e/global-setup.mts",
  // Generous for a first compile in `next dev`, which a cold server (CI) does on every page.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  workers: 2,
  // The plain list, and the other checkouts running a check (e2e/also-running.mts).
  reporter: [["list"], ["./e2e/also-running.mts"]],
  shard: A11Y_SHARD ? { current: Number(A11Y_SHARD[1]), total: Number(A11Y_SHARD[2]) } : null,
  use: {
    baseURL: base,
    // The installed Chrome (preinstalled on CI), so nothing downloads.
    channel: "chrome",
    viewport: DESKTOP,
    // Without the screencast, which costs a busy CI runner time on every test that passes.
    trace: { mode: "retain-on-failure", screenshots: false },
    screenshot: "only-on-failure",
  },
  projects: [
    // The Demo is clicked through with smoke, as both check that pages work end to end.
    { name: "smoke", testMatch: ["smoke.spec.mts", "demo.spec.mts"] },
    { name: "a11y", testMatch: "a11y.spec.mts", fullyParallel: true },
    { name: "capture", testMatch: "capture.spec.mts", use: { trace: "off", screenshot: "off" } },
    { name: "screenshots", testMatch: "screenshots.spec.mts", use: { trace: "off", screenshot: "off" } },
  ],
  // Quiet: the dev server's own errors are smoke's to report. DEBUG=pw:webserver shows both servers' output.
  webServer: [
    {
      name: "API",
      // Its own test schema, rebuilt from supabase/migrations first.
      command: `node ../scripts/test-schema.mjs rebuild && uv run uvicorn --factory app.main:create_app --port ${new URL(apiBase).port}`,
      cwd: "api",
      url: `${apiBase}/health`,
      env: { DB_SCHEMA: testSchema() },
      reuseExistingServer: true,
      timeout: 120_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
      stderr: "ignore",
    },
    {
      name: "app",
      command: `npx next dev -p ${new URL(base).port}`,
      url: base,
      env: { API_URL: apiBase },
      reuseExistingServer: true,
      timeout: 120_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
      stderr: "ignore",
    },
  ],
});
