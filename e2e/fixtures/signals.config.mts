// A run for e2e/signals.test.mts: a webServer that writes its pid, and a test that never ends.
import { defineConfig } from "@playwright/test";
import { stopServersOnSignals } from "../servers.mts";

stopServersOnSignals();

const SERVER =
  "require('node:fs').writeFileSync(process.env.PID_FILE, String(process.pid)); require('node:http').createServer((q, s) => s.end()).listen(Number(process.env.PORT))";

export default defineConfig({
  testDir: ".",
  testMatch: "hang.fixture.mts",
  reporter: "line",
  outputDir: process.env.OUTPUT_DIR,
  timeout: 0,
  webServer: { command: `node -e "${SERVER}"`, url: `http://127.0.0.1:${process.env.PORT}` },
});
