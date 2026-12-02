// A reporter naming each other checkout running a browser check, at the start and again under a
// failure: one competing for the machine can make a check fail that passes alone.
import { execFileSync } from "node:child_process";
import { dirname, relative } from "node:path";
import type { FullResult, Reporter } from "@playwright/test/reporter";

type Check = { pid: string; name: string; started: Date };

const CHECKS = /\bplaywright(?:\.js)? test\b.*--project[= ](smoke|a11y|capture|screenshots)\b/;

/** The browser checks in `ps -Ao pid,lstart,command` output. A run shows more than once (npm's shell, then Node). */
export function parseChecks(psOutput: string): Check[] {
  return psOutput.split("\n").flatMap((line) => {
    // pid, then lstart's five fields (weekday, month, day, time, year), then the command.
    const match = line.trim().match(/^(\d+)\s+(\S+\s+\S+\s+\d+\s+[\d:]+\s+\d+)\s+(.*)$/);
    const name = match?.[3].match(CHECKS)?.[1];
    return match && name ? [{ pid: match[1], name, started: new Date(match[2]) }] : [];
  });
}

/** Each pid's working directory, from `lsof -a -p <pids> -d cwd -Fn` output. */
export function parseDirectories(lsofOutput: string) {
  const directories = new Map<string, string>();
  let pid: string | undefined;
  for (const line of lsofOutput.split("\n")) {
    if (line.startsWith("p")) pid = line.slice(1);
    else if (line.startsWith("n") && pid) directories.set(pid, line.slice(1));
  }
  return directories;
}

/** One line per check running in another checkout than `self`, oldest first, naming its folder relative to the main checkout. */
export function alsoRunningLines(checks: Check[], directories: Map<string, string>, where: { self: string; mainCheckout: string }) {
  const seen = new Set<string>();
  return checks
    .filter((check) => directories.has(check.pid) && directories.get(check.pid) !== where.self)
    .sort((a, b) => a.started.getTime() - b.started.getTime())
    .flatMap((check) => {
      const folder = directories.get(check.pid)!;
      const key = `${check.name} ${folder}`;
      if (seen.has(key)) return [];
      seen.add(key);
      const inside = relative(where.mainCheckout, folder);
      const name = !inside ? "the main checkout" : inside.startsWith("..") ? folder : inside;
      return [`Also running: ${check.name} in ${name} (since ${check.started.toTimeString().slice(0, 5)})`];
    });
}

/** The lines for this machine's browser checks in other checkouts; none when ps or lsof can't say. */
export function alsoRunning(self = process.cwd()) {
  try {
    const checks = parseChecks(execFileSync("ps", ["-Ao", "pid,lstart,command"], { encoding: "utf8" }));
    if (!checks.length) return [];
    const pids = checks.map((check) => check.pid).join(",");
    // lsof exits non-zero when a pid has gone since ps listed it, with the rest still printed.
    let lsof;
    try {
      lsof = execFileSync("lsof", ["-a", "-p", pids, "-d", "cwd", "-Fn"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    } catch (error) {
      lsof = (error as { stdout?: string }).stdout ?? "";
    }
    const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: self, encoding: "utf8" });
    return alsoRunningLines(checks, parseDirectories(lsof), { self, mainCheckout: dirname(common.trim()) });
  } catch {
    return [];
  }
}

export default class AlsoRunning implements Reporter {
  // Before the servers start, which can take a minute.
  constructor() {
    const lines = alsoRunning();
    if (lines.length) console.log(`${lines.join("\n")}\n`);
  }

  onEnd(result: FullResult) {
    const lines = result.status === "passed" ? [] : alsoRunning();
    if (lines.length) console.error(`\n${lines.join("\n")}`);
  }

  printsToStdio() {
    return false;
  }
}
