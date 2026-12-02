// The lock that lets one checkout at a time run the pre-commit hook's heavy checks, the unit tests
// and the story tests, so two sessions committing at once don't need twice the memory. It lives in
// git's common folder, which every worktree shares, and names the holder's pid and checkout.
import { execFileSync } from "node:child_process";
import { linkSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

const LOCK_FILE = "bigfoot-precommit.lock";

/** The lock's path for the checkout at `cwd`: the same for the main checkout and every worktree. */
export function lockPath(cwd) {
  const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd, encoding: "utf8" });
  return join(common.trim(), LOCK_FILE);
}

/** Whether a process with `pid` is running. */
export function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

/**
 * The line a waiting commit prints, naming the holder's checkout from the main checkout.
 * @param {string} worktree the holder's checkout
 * @param {string} lock the lock's path, in the main checkout's .git
 */
export function waitingLine(worktree, lock) {
  const inside = relative(dirname(dirname(lock)), worktree);
  const where = !inside ? "the main checkout" : inside.startsWith("..") ? worktree : inside;
  return `pre-commit: waiting for the commit in ${where} to finish its tests`;
}

/** The lock's holder, or null when the file is gone or unreadable. */
function holderOf(path) {
  try {
    const holder = JSON.parse(readFileSync(path, "utf8"));
    return Number.isInteger(holder.pid) ? holder : null;
  } catch {
    return null;
  }
}

/** Whether nobody holds the lock at `path`: no file, one that can't be read, or a holder that has exited. */
function isStale(path) {
  const holder = holderOf(path);
  return !holder || !isAlive(holder.pid);
}

/**
 * Deletes the lock at `path` if it's stale, deciding under the `<path>.takeover` guard: unguarded,
 * two waiters could find one dead holder, and the second would delete the lock the first just took.
 * @param {string} path
 * @param {string} draft the waiter's own lock file, already written
 */
export function removeStale(path, draft) {
  const guard = `${path}.takeover`;
  try {
    linkSync(draft, guard);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    // A guard is held for a moment, so one whose holder has exited was left by a waiter killed in it.
    if (isStale(guard)) rmSync(guard, { force: true });
    return;
  }
  try {
    if (isStale(path)) rmSync(path, { force: true });
  } finally {
    rmSync(guard, { force: true });
  }
}

/**
 * Takes the lock at `path` for `worktree`, waiting while a live process holds it. A lock whose
 * holder has exited (a crashed or killed commit) is taken over. Calls `onWait` once, with the
 * waiting line, if it has to wait. Resolves a function that lets the lock go.
 * @param {string} path
 * @param {{ worktree: string, pid?: number, onWait?: (line: string) => void, pollMs?: number }} options
 * @returns {Promise<() => void>}
 */
export async function acquireLock(path, { worktree, pid = process.pid, onWait = () => {}, pollMs = 500 }) {
  const mine = JSON.stringify({ pid, worktree });
  const draft = `${path}.${pid}`;
  writeFileSync(draft, mine);
  let told = false;
  try {
    for (;;) {
      try {
        // A hard link appears whole or not at all, so a reader never sees a half-written lock.
        linkSync(draft, path);
        break;
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
      }
      const holder = holderOf(path);
      if (!holder || !isAlive(holder.pid)) {
        removeStale(path, draft);
        continue;
      }
      if (!told) onWait(waitingLine(holder.worktree, path));
      told = true;
      await new Promise((resolve) => setTimeout(resolve, pollMs));
    }
  } finally {
    rmSync(draft, { force: true });
  }
  const release = () => {
    if (holderOf(path)?.pid === pid) rmSync(path, { force: true });
    process.off("exit", release);
  };
  process.on("exit", release);
  return release;
}
