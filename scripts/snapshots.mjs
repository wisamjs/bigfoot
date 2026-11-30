#!/usr/bin/env node
// Retakes the picture of every Pages story, dark and light, in docs/snapshots/ (scripts/snapshot-store.mjs).
//   npm run snapshots              runs the Pages story files' tests and takes the pictures as they pass
//   node scripts/snapshots.mjs <command…>   takes them during <command> instead
// The pre-commit hook's runner (scripts/pre-commit.mjs) does the same around its story tests, quietly.
// The story tests take the pictures (.storybook/snapshots.ts) only when SNAPSHOTS_LOG is set, as here,
// so CI's story tests take none. When the command passes, pictures of stories that no longer exist
// are removed. A story that errors fails its test, which names it, and nothing is removed.
// Needs no Storybook running: the story tests render in their own Chrome.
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
