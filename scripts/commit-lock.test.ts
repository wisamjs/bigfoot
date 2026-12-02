import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { acquireLock, lockPath, removeStale, waitingLine } from "./commit-lock.mjs";

const MODULE = join(import.meta.dirname, "commit-lock.mjs");

let main: string;
let lock: string;
const children: ChildProcess[] = [];
beforeEach(() => {
  main = realpathSync(mkdtempSync(join(tmpdir(), "commit-lock-")));
  mkdirSync(join(main, ".git"));
  lock = join(main, ".git", "bigfoot-precommit.lock");
});
afterEach(() => {
  vi.unstubAllEnvs();
  for (const child of children) child.kill("SIGKILL");
  rmSync(main, { recursive: true, force: true });
});

/** Another checkout's commit: a process that takes the lock, then lets it go when sent a line. */
async function otherCommit(worktree: string) {
  const script = `
    import { acquireLock } from ${JSON.stringify(MODULE)};
    const release = await acquireLock(${JSON.stringify(lock)}, { worktree: ${JSON.stringify(worktree)} });
    console.log("held");
    process.stdin.once("data", () => { release(); process.exit(0); });
  `;
  const child = spawn(process.execPath, ["--input-type=module", "-e", script], { stdio: ["pipe", "pipe", "inherit"] });
  children.push(child);
  await new Promise<void>((resolve) => child.stdout?.once("data", () => resolve()));
  return child;
}

describe("lockPath", () => {
  it("is the same file for the main checkout and its worktrees", () => {
    // Inside the pre-commit hook, git's own variables would point every git command at this repo.
    for (const name of Object.keys(process.env).filter((key) => key.startsWith("GIT_"))) vi.stubEnv(name, undefined);
    const git = (...args: string[]) => execFileSync("git", args, { cwd: main, stdio: "ignore" });
    rmSync(join(main, ".git"), { recursive: true });
    git("init", "-q");
    git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "start");
    git("worktree", "add", "-q", join(main, ".claude/worktrees/big-1"));
    expect(lockPath(join(main, ".claude/worktrees/big-1"))).toBe(lockPath(main));
    expect(lockPath(main)).toBe(join(main, ".git", "bigfoot-precommit.lock"));
  });
});

describe("waitingLine", () => {
  it("names a worktree from the main checkout, or the main checkout itself", () => {
    expect(waitingLine(join(main, ".claude/worktrees/big-7"), lock)).toBe(
      "pre-commit: waiting for the commit in .claude/worktrees/big-7 to finish its tests",
    );
    expect(waitingLine(main, lock)).toBe("pre-commit: waiting for the commit in the main checkout to finish its tests");
  });
});

describe("acquireLock", () => {
  it("makes a second worktree's commit wait for the first, printing one line naming it", async () => {
    const first = await otherCommit(join(main, ".claude/worktrees/big-1"));
    const lines: string[] = [];
    let held = false;
    const second = acquireLock(lock, {
      worktree: join(main, ".claude/worktrees/big-2"),
      pollMs: 20,
      onWait: (line) => lines.push(line),
    }).then((release) => {
      held = true;
      return release;
    });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(held).toBe(false);
    expect(lines).toEqual(["pre-commit: waiting for the commit in .claude/worktrees/big-1 to finish its tests"]);
    first.stdin?.write("go\n");
    const release = await second;
    expect(lines).toHaveLength(1);
    release();
    expect(existsSync(lock)).toBe(false);
  });

  it("takes over a lock left by a commit that was killed", async () => {
    const killed = await otherCommit(join(main, ".claude/worktrees/big-1"));
    killed.kill("SIGKILL");
    await new Promise((resolve) => killed.once("exit", resolve));
    expect(existsSync(lock)).toBe(true);
    const lines: string[] = [];
    const release = await acquireLock(lock, { worktree: main, pollMs: 20, onWait: (line) => lines.push(line) });
    expect(lines).toEqual([]);
    release();
  });

  it("takes over a lock file it can't read", async () => {
    writeFileSync(lock, "{");
    const release = await acquireLock(lock, { worktree: main });
    release();
    expect(existsSync(lock)).toBe(false);
  });
});

/** A pid no process has any more. */
async function deadPid() {
  const child = spawn(process.execPath, ["-e", ""]);
  await new Promise((resolve) => child.once("exit", resolve));
  return child.pid!;
}

describe("removeStale", () => {
  let draft: string;
  beforeEach(() => {
    draft = `${lock}.${process.pid}`;
    writeFileSync(draft, JSON.stringify({ pid: process.pid, worktree: main }));
  });

  it("deletes a dead holder's lock, and lets its guard go", async () => {
    writeFileSync(lock, JSON.stringify({ pid: await deadPid(), worktree: main }));
    removeStale(lock, draft);
    expect(existsSync(lock)).toBe(false);
    expect(existsSync(`${lock}.takeover`)).toBe(false);
  });

  // Another waiter found the same dead holder first, took over, and holds the lock by now.
  it("leaves a lock that a live commit took after this waiter found it stale", () => {
    writeFileSync(lock, JSON.stringify({ pid: process.pid, worktree: main }));
    removeStale(lock, draft);
    expect(existsSync(lock)).toBe(true);
  });

  it("leaves the lock alone while another waiter holds the guard", async () => {
    writeFileSync(lock, JSON.stringify({ pid: await deadPid(), worktree: main }));
    writeFileSync(`${lock}.takeover`, JSON.stringify({ pid: process.pid, worktree: main }));
    removeStale(lock, draft);
    expect(existsSync(lock)).toBe(true);
    expect(existsSync(`${lock}.takeover`)).toBe(true);
  });

  it("clears a guard left by a waiter that was killed while taking over", async () => {
    writeFileSync(`${lock}.takeover`, JSON.stringify({ pid: await deadPid(), worktree: main }));
    removeStale(lock, draft);
    expect(existsSync(`${lock}.takeover`)).toBe(false);
  });
});
