// Which dev server and API the browser checks use: this checkout's when they're running, else new
// ones on free ports, so a check never passes against another checkout's code. Playwright's
// webServer starts what isn't running (playwright.config.mts); choosing the port is what it can't do.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

/** What `root` lacks to run the servers: its own node_modules, and .env.local unless the environment carries the secrets (CI). */
export function setupProblems(root: string, env: Record<string, string | undefined> = process.env) {
  const problems = [];
  if (!existsSync(resolve(root, "node_modules/next/package.json"))) problems.push("node_modules is not installed");
  if (!existsSync(resolve(root, ".env.local")) && !env.AUTH_SECRET) problems.push(".env.local is missing");
  return problems;
}

/** The working directory of the process listening on `port`, or null when nothing listens there. */
function listenerDirectory(port: string) {
  try {
    const pid = execFileSync("lsof", ["-ti", `tcp:${port}`, "-sTCP:LISTEN"], { encoding: "utf8" }).split("\n")[0];
    const out = execFileSync("lsof", ["-a", "-p", pid, "-d", "cwd", "-Fn"], { encoding: "utf8" });
    return out.match(/^n(.+)$/m)?.[1] ?? "unknown";
  } catch {
    return null;
  }
}

/** A port nothing listens on, from a child Node, so the config can stay synchronous. */
function freePort() {
  const script = "const s = require('node:net').createServer().listen(0, '127.0.0.1', () => { console.log(s.address().port); s.close(); })";
  return execFileSync(process.execPath, ["-e", script], { encoding: "utf8" }).trim();
}

/** `url` when nothing holds its port or this checkout's `directory` does; else `url` on a free port. */
function plan(url: string, directory: string) {
  const held = listenerDirectory(new URL(url).port);
  if (held === null || held === directory) return { url, reuse: held !== null };
  const free = new URL(url);
  free.port = freePort();
  return { url: free.origin, reuse: false };
}

/**
 * The servers a run uses, `base` and `apiBase` unless another checkout holds their ports. A running
 * dev server of this checkout points at `apiBase`, so it can't be reused when another checkout's
 * API holds that port.
 */
export function planServers(root: string, base: string, apiBase: string) {
  const problems = setupProblems(root);
  if (problems.length) {
    throw new Error(`This checkout isn't set up: ${problems.join(" and ")}. Run \`npm run worktree:setup\`, then rerun.`);
  }
  const api = plan(apiBase, resolve(root, "api"));
  const app = plan(base, root);
  if (app.reuse && api.url !== apiBase) {
    throw new Error(
      `This checkout's dev server at ${base} may be talking to another checkout's API, since ${apiBase} ` +
        "isn't this checkout's. Stop the dev server and rerun; the check then starts one pointed at its own API.",
    );
  }
  if (app.url !== base || api.url !== apiBase) console.log(`Using this checkout's servers: ${app.url} (app), ${api.url} (API)\n`);
  return { base: app.url, apiBase: api.url };
}

/**
 * Node exits on SIGTERM or SIGHUP without stopping the servers webServer started, as Playwright does
 * on Ctrl-C (SIGINT), which would leave a dev server of 1–3 GB behind; so either becomes a SIGINT.
 */
export function stopServersOnSignals() {
  for (const signal of ["SIGTERM", "SIGHUP"] as const) process.once(signal, () => process.kill(process.pid, "SIGINT"));
}
