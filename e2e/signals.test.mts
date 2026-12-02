import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function freePort() {
  return new Promise<number>((resolve) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });
}

function alive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function until(done: () => boolean, timeoutMs: number) {
  for (const deadline = performance.now() + timeoutMs; !done();) {
    if (performance.now() > deadline) throw new Error(`still waiting after ${timeoutMs / 1000}s`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

// A run stopped by a signal, as a closed terminal or a timed-out CI step stops it, once left a dev
// server of 1–3 GB behind.
describe("a browser check stopped by a signal", () => {
  it.concurrent.each(["SIGINT", "SIGTERM", "SIGHUP"] as const)(
    "stops the server it started on %s",
    async (signal) => {
      const dir = mkdtempSync(join(tmpdir(), "bigfoot-signals-"));
      const env = {
        ...process.env,
        PORT: String(await freePort()),
        PID_FILE: join(dir, "pid"),
        STARTED: join(dir, "started"),
        OUTPUT_DIR: join(dir, "results"),
      };
      const run = spawn(process.execPath, ["node_modules/@playwright/test/cli.js", "test", "--config", "e2e/fixtures/signals.config.mts"], {
        env,
        stdio: "ignore",
      });
      let server = 0;
      try {
        await until(() => existsSync(env.STARTED), 30_000);
        server = Number(readFileSync(env.PID_FILE, "utf8"));
        expect(alive(server)).toBe(true);
        run.kill(signal);
        await once(run, "exit");
        expect(alive(server)).toBe(false);
      } finally {
        // So a failure here leaves nothing behind either.
        run.kill("SIGKILL");
        if (server && alive(server)) process.kill(server, "SIGKILL");
        rmSync(dir, { recursive: true, force: true });
      }
    },
    60_000,
  );
});
