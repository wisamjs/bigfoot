#!/usr/bin/env node
// Prints what failed in a PR's latest CI runs, small enough to read in one go: for each failed job,
// each failed test's name with its first error line, then the tail of its failed steps' logs,
// without the colour codes, timestamps and job/step prefixes `gh run view --log-failed` puts on
// every line, and with each DOM dump cut to a few lines. A run still going is read too: `gh run view
// --log-failed` refuses until every job ends, so each of its failed jobs is read from the Actions API
// as soon as that job ends, and the jobs still running are named (BIG-323).
//   npm run ci-failures                the current branch's latest runs
//   npm run ci-failures -- <pr>        PR <pr>'s
import { execFileSync } from "node:child_process";

/** Lines of each failed job's log kept from its end, where the exit status and often the error are. */
export const TAIL_LINES = 25;

/** Error lines kept from anywhere in a job's log: a failing test's message can sit well above the tail. */
export const ERROR_LINES = 15;

const ERROR = /\b(FAIL|Error|AssertionError)\b|✗|×|##\[error\]/;

/** Lines of a DOM dump kept: enough to see where it is, not the whole page. */
export const DOM_LINES = 4;

/** A Vitest failure's heading: ` FAIL  |storybook (chromium)| src/a.stories.tsx > Phone`. */
const FAILED_TEST = /^\s*FAIL\s+(.*\S)\s*$/;
/**
 * The line that says what went wrong in a failure: Testing Library's "Unable to find…", an
 * assertion's "expected…", or an error with a message. `TestingLibraryElementError:` alone, with
 * its message lines below, isn't one.
 */
const FIRST_ERROR = /Unable to find|\bexpected\b|Error:\s*\S/;
/** A line of a DOM dump, as Testing Library prints one: a tag, an attribute, a closing `>`, or text inside. */
const DOM_LINE = /^\s*(<|\/?>|[\w:-]+="[^"]*"$)/;
/** Indented text inside a DOM dump, such as a heading's words; not a stack frame (`❯`, `at`). */
const DOM_TEXT = /^\s{2,}(?!❯|at\s)\S/;

const ANSI = /\x1b\[[0-9;]*m|\^\[\[[0-9;]*m/g;
const TIMESTAMP = /^﻿?\d{4}-\d\d-\d\dT[\d:.]+Z ?/;

/**
 * `gh run view --log-failed` output as one section per job: each line is
 * `<job>\t<step>\t<timestamp> <text>`. Colour codes and timestamps go, the job heads its section,
 * and a section keeps the first few error lines, then its last `tail` lines.
 */
export function digest(log, tail = TAIL_LINES) {
  const jobs = new Map();
  for (const line of log.split("\n")) {
    const [job, step, ...rest] = line.split("\t");
    if (!job || step === undefined || !rest.length) continue;
    const text = rest.join("\t").replace(ANSI, "").replace(TIMESTAMP, "").trimEnd();
    if (!text) continue;
    jobs.set(job, [...(jobs.get(job) ?? []), text]);
  }
  return [...jobs].map(([job, lines]) => `== ${job}\n${section(lines, tail)}`).join("\n\n");
}

/**
 * Each failed test once, with the first line under its heading that says what went wrong, so the
 * assertion shows even when a DOM dump fills the tail.
 */
export function failedTests(lines) {
  const tests = new Map();
  let current = null;
  for (const text of lines) {
    const heading = FAILED_TEST.exec(text);
    if (heading) {
      current = heading[1];
      if (!tests.has(current)) tests.set(current, null);
    } else if (current && tests.get(current) === null && FIRST_ERROR.test(text)) {
      tests.set(current, text.trim());
    }
  }
  return [...tests].map(([name, error]) => (error ? `✗ ${name}\n    ${error}` : `✗ ${name}`));
}

/** `lines` with each run of DOM-dump lines cut to its first `keep`, and a count of the rest. */
export function cutDomDumps(lines, keep = DOM_LINES) {
  const out = [];
  let run = [];
  const flush = () => {
    out.push(...run.slice(0, keep));
    if (run.length > keep) out.push(`  … ${run.length - keep} more line(s) of DOM`);
    run = [];
  };
  for (const text of lines) {
    if (DOM_LINE.test(text) || (run.length && DOM_TEXT.test(text))) run.push(text);
    else {
      flush();
      out.push(text);
    }
  }
  flush();
  return out;
}

/**
 * A job's failed tests and their errors, then its error lines not already in its tail, then the
 * tail, with a gap marked between them. DOM dumps are cut to a few lines.
 */
function section(lines, tail) {
  const tests = failedTests(lines);
  const tailStart = Math.max(lines.length - tail, 0);
  const errors = lines
    .slice(0, tailStart)
    .filter((text) => ERROR.test(text))
    .slice(0, ERROR_LINES);
  const kept = cutDomDumps(lines.slice(tailStart));
  const log = errors.length ? [...errors, "…", ...kept] : kept;
  return (tests.length ? [...tests, "--", ...log] : log).join("\n");
}

/**
 * A job's raw log, as the Actions API serves it (no job or step on each line), in the
 * `<job>\t<step>\t<text>` form `digest` reads.
 */
export function asRunLog(job, raw) {
  return raw
    .split("\n")
    .map((text) => `${job}\tlog\t${text}`)
    .join("\n");
}

/**
 * What to print for a branch's latest runs: each finished run's failed jobs, from `failedLog`; each
 * failed job of a run still going, from `jobLog`; then the jobs still running.
 * @param {string} branch
 * @param {{ databaseId: number, workflowName: string, status: string, conclusion: string, headSha: string }[]} runs newest first
 * @param {{ failedLog: (run: number) => string, jobs: (run: number) => { databaseId: number, name: string, status: string, conclusion: string }[], jobLog: (job: number) => string }} read
 */
export function report(branch, runs, { failedLog, jobs, jobLog }) {
  const latest = runs.filter((r) => r.headSha === runs[0]?.headSha);
  if (!latest.length) return [`no runs for ${branch} yet`];
  const out = [];
  const running = [];
  for (const r of latest) {
    if (r.status === "completed") {
      if (r.conclusion === "failure") out.push(`# ${r.workflowName} (run ${r.databaseId})\n${digest(failedLog(r.databaseId))}\n`);
      continue;
    }
    const all = jobs(r.databaseId);
    running.push(...all.filter((job) => job.status !== "completed").map((job) => job.name));
    const failed = all.filter((job) => job.conclusion === "failure");
    if (failed.length) {
      const logs = failed.map((job) => digest(asRunLog(job.name, jobLog(job.databaseId)))).join("\n\n");
      out.push(`# ${r.workflowName} (run ${r.databaseId}, still running)\n${logs}\n`);
    }
  }
  if (!out.length)
    out.push(
      running.length ? `nothing has failed yet in the latest runs of ${branch}` : `✓ nothing failed in the latest runs of ${branch}`,
    );
  if (running.length) out.push(`still running: ${running.join(", ")}`);
  return out;
}

const gh = (...args) => execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim();

if (import.meta.url === `file://${process.argv[1]}`) {
  const pr = process.argv[2];
  const branch = pr
    ? JSON.parse(gh("pr", "view", pr, "--json", "headRefName")).headRefName
    : execFileSync("git", ["branch", "--show-current"], { encoding: "utf8" }).trim();
  const runs = JSON.parse(
    gh("run", "list", "--branch", branch, "--limit", "10", "--json", "databaseId,workflowName,status,conclusion,headSha"),
  );
  const lines = report(branch, runs, {
    failedLog: (run) => gh("run", "view", String(run), "--log-failed"),
    jobs: (run) => JSON.parse(gh("run", "view", String(run), "--json", "jobs")).jobs,
    jobLog: (job) => gh("api", `repos/{owner}/{repo}/actions/jobs/${job}/logs`),
  });
  console.log(lines.join("\n"));
}
