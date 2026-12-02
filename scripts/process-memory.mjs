// The memory a process and everything it started use, sampled from `ps`, so the pre-commit hook can
// log each check's peak. A process tree, not a process group: Playwright starts Chrome in a group of
// its own, but Chrome stays the child of the Vitest process that launched it.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

/**
 * Each process's parent and resident memory in KB, from `ps -Ao pid=,ppid=,rss=` output.
 * @param {string} psOutput
 * @returns {Map<number, { ppid: number, rss: number }>}
 */
export function parseProcesses(psOutput) {
  const processes = new Map();
  for (const line of psOutput.split("\n")) {
    const [pid, ppid, rss] = line.trim().split(/\s+/).map(Number);
    if (Number.isInteger(pid) && Number.isInteger(ppid) && Number.isInteger(rss)) processes.set(pid, { ppid, rss });
  }
  return processes;
}

/**
 * The resident memory in KB of `root` and every process under it.
 * @param {Map<number, { ppid: number, rss: number }>} processes
 * @param {number} root
 */
export function treeKb(processes, root) {
  const children = new Map();
  for (const [pid, { ppid }] of processes) children.set(ppid, [...(children.get(ppid) ?? []), pid]);
  let total = 0;
  const stack = [root];
  while (stack.length > 0) {
    const pid = stack.pop();
    total += processes.get(pid)?.rss ?? 0;
    stack.push(...(children.get(pid) ?? []));
  }
  return total;
}

/** Memory as the summary prints it: MB below 1 GB, GB with one decimal from there. */
export function formatKb(kb) {
  const mb = kb / 1024;
  return mb < 1024 ? `${Math.round(mb)} MB` : `${(mb / 1024).toFixed(1)} GB`;
}

async function listProcesses() {
  const { stdout } = await run("ps", ["-Ao", "pid=,ppid=,rss="]);
  return parseProcesses(stdout);
}

/**
 * Samples, every `intervalMs`, the memory of `root`'s tree and of each tree `track` is given.
 * `track(pid, peak)` raises `peak.kb` to the tree's highest sample until `untrack(pid)`.
 * @param {number} root
 */
export function watchMemory(root, { intervalMs = 500, list = listProcesses } = {}) {
  const tracked = new Map();
  let totalKb = 0;
  let sampling = false;
  const sample = async () => {
    if (sampling) return;
    sampling = true;
    try {
      const processes = await list();
      totalKb = Math.max(totalKb, treeKb(processes, root));
      for (const [pid, peak] of tracked) peak.kb = Math.max(peak.kb, treeKb(processes, pid));
    } catch {
      // ps can fail while the machine is short of memory; the next sample tries again.
    } finally {
      sampling = false;
    }
  };
  const timer = setInterval(sample, intervalMs);
  timer.unref();
  return {
    track: (pid, peak) => tracked.set(pid, peak),
    untrack: (pid) => tracked.delete(pid),
    sample,
    stop: () => {
      clearInterval(timer);
      return totalKb;
    },
  };
}
