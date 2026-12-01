#!/usr/bin/env node
// Retakes every Pages story's picture, dark and light, in docs/snapshots/: `npm run snapshots`, or
// `node scripts/snapshots.mjs <command…>` to take them during a command. The story tests take
// pictures only when SNAPSHOTS_LOG is set, so CI's take none.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pagesStoryFiles, ROOT, settleSnapshots } from "./snapshot-store.mjs";

const command = process.argv.length > 2 ? process.argv.slice(2) : ["npx", "vitest", "run", "--project", "storybook", ...pagesStoryFiles()];
const temp = mkdtempSync(join(tmpdir(), "snapshots-"));
try {
  process.exitCode = run(join(temp, "written.txt"));
} finally {
  rmSync(temp, { recursive: true, force: true });
}

/** Runs the command with SNAPSHOTS_LOG set to `log`, then prunes; returns the exit code. */
function run(log) {
  const started = Date.now();
  const { status } = spawnSync(command[0], command.slice(1), { cwd: ROOT, stdio: "inherit", env: { ...process.env, SNAPSHOTS_LOG: log } });
  if (status !== 0) return status ?? 1;
  const settled = settleSnapshots(log, { seconds: Math.round((Date.now() - started) / 1000) });
  if ("problem" in settled) {
    console.error(settled.problem);
    return 1;
  }
  console.log(settled.summary);
  return 0;
}
