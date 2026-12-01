// What scripts/smoke.mjs and scripts/a11y.mjs share as runs (BIG-322): a time limit, so a hung run
// can't keep its dev server, API, and Chrome alive, and a line for each other checkout running a
// browser check, since one competing for the machine can make a check fail that passes alone.
import { execFileSync } from "node:child_process";
import { dirname, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
// A full local a11y run takes about 4 minutes, and each CI shard about 3.5 with setup.
const DEFAULT_LIMIT_MS = 5 * 60_000;
const CHECKS = /(?:^|[\s/])node\s+(?:\S*\/)?scripts\/(smoke|a11y|capture|screenshots)\.mjs\b/;

/**
 * The time limit: CHECK_TIME_LIMIT_MS when set (the tests shorten it), else 5 minutes.
 * @param {Record<string, string | undefined>} env
 */
export function timeLimitMs(env = process.env) {
  const ms = Number(env.CHECK_TIME_LIMIT_MS);
  return ms > 0 ? ms : DEFAULT_LIMIT_MS;
}

/** A duration as people say it: "5 min", "90s", "0.3s". */
export function duration(ms) {
  return ms >= 60_000 && ms % 60_000 === 0 ? `${ms / 60_000} min` : `${ms / 1000}s`;
}

/**
 * The browser checks in `ps -Ao pid,lstart,command` output: each one's pid, script name, and start.
 * `npm run a11y` shows twice (its shell and node), which alsoRunningLines() counts once.
 * @param {string} psOutput
 * @returns {{ pid: string, name: string, started: Date }[]}
 */
export function parseChecks(psOutput) {
  return psOutput.split("\n").flatMap((line) => {
    // pid, then lstart's five fields ("Mon Nov 30 20:26:01 2026"), then the command.
    const match = line.trim().match(/^(\d+)\s+(\S+\s+\S+\s+\d+\s+[\d:]+\s+\d+)\s+(.*)$/);
    const name = match?.[3].match(CHECKS)?.[1];
    return name ? [{ pid: match[1], name, started: new Date(match[2]) }] : [];
  });
}

/** Each pid's working directory, from `lsof -a -p <pids> -d cwd -Fn` output. */
export function parseDirectories(lsofOutput) {
  const directories = new Map();
  let pid;
  for (const line of lsofOutput.split("\n")) {
    if (line.startsWith("p")) pid = line.slice(1);
    else if (line.startsWith("n") && pid) directories.set(pid, line.slice(1));
  }
  return directories;
}

/**
 * One line per check running in another checkout than `self`, oldest first, its folder relative to
 * the main checkout: "Also running: a11y in .claude/worktrees/big-305 (since 20:26)".
 */
export function alsoRunningLines(checks, directories, { self, mainCheckout }) {
  const seen = new Set();
  return checks
    .filter((check) => directories.has(check.pid) && directories.get(check.pid) !== self)
    .sort((a, b) => a.started - b.started)
    .flatMap((check) => {
      const folder = directories.get(check.pid);
      const key = `${check.name} ${folder}`;
      if (seen.has(key)) return [];
      seen.add(key);
      const inside = relative(mainCheckout, folder);
      const where = !inside ? "the main checkout" : inside.startsWith("..") ? folder : inside;
      const since = check.started.toTimeString().slice(0, 5);
      return [`Also running: ${check.name} in ${where} (since ${since})`];
    });
}

/** The main checkout, which holds every worktree's git data; this checkout when git can't say. */
function mainCheckout() {
  try {
    const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: ROOT, encoding: "utf8" });
    return dirname(common.trim());
  } catch {
    return ROOT;
  }
}

/** The lines for this machine's browser checks in other checkouts; none when ps or lsof can't say. */
export function alsoRunning() {
  try {
    const checks = parseChecks(execFileSync("ps", ["-Ao", "pid,lstart,command"], { encoding: "utf8" }));
    if (!checks.length) return [];
    const pids = checks.map((check) => check.pid).join(",");
    // lsof exits non-zero when a pid has gone since ps listed it, with the rest still printed.
    let lsof;
    try {
      lsof = execFileSync("lsof", ["-a", "-p", pids, "-d", "cwd", "-Fn"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    } catch (error) {
      lsof = error.stdout ?? "";
    }
    return alsoRunningLines(checks, parseDirectories(lsof), { self: ROOT, mainCheckout: mainCheckout() });
  } catch {
    return [];
  }
}

/**
 * Starts a check's run, first thing, before its servers: prints the other checkouts' running checks,
 * prints them again under a failure, and stops the run once it has gone on for the time limit,
 * naming `where()` it was. Exiting stops the servers it started (scripts/servers.mjs) and its Chrome
 * (scripts/chrome.mjs).
 */
export function startCheck(name, where, limitMs = timeLimitMs()) {
  const others = alsoRunning();
  if (others.length) console.log(`${others.join("\n")}\n`);
  process.on("exit", (code) => {
    if (!code) return;
    const now = alsoRunning();
    if (now.length) console.error(`\n${now.join("\n")}`);
  });
  setTimeout(() => {
    console.error(`\n✗ npm run ${name} stopped after ${duration(limitMs)}, on ${where()}`);
    process.exit(1);
  }, limitMs);
}
