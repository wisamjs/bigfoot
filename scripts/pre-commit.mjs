#!/usr/bin/env node
// The pre-commit hook's checks, run quietly so a commit costs an agent a line, not a screen. A
// staged file with unstaged changes is left unfixed, so a partial stage stays partial. The
// package.json scripts stay as they are for CI's jobs, which run them too.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join, matchesGlob, relative } from "node:path";
import { changes } from "./code-changed.mjs";
import { acquireLock, lockPath } from "./commit-lock.mjs";
import { formatKb, watchMemory } from "./process-memory.mjs";
import { ROOT, settleSnapshots } from "./snapshot-store.mjs";

export const LOG_DIR = ".precommit-logs";
/** How many checks run at once: the heavy checks take one turn, one at a time, the rest share the others. */
const JOBS = Math.max(2, Number(process.env.PRE_COMMIT_JOBS) || Math.min(4, Math.floor(availableParallelism() / 4)));
/** The longest error line printed in a failure summary; the log keeps it whole. */
const SUMMARY_WIDTH = 300;

const PRETTIER_FILES = /\.(ts|tsx|mts|mjs|js|css|html)$/;
const ESLINT_FILES = /\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$/;
const PYTHON_FILES = /^(api|scripts)\/.+\.py$/;
const CSPELL = JSON.parse(readFileSync(join(ROOT, "cspell.json"), "utf8"));

const bin = (tool) => join(ROOT, "node_modules/.bin", tool);
const npmRun = (script, ...args) => ["npm", "run", "--silent", script, ...(args.length > 0 ? ["--", ...args] : [])];
/** A path from the repo root as seen from api/, where Ruff and pytest run. */
const fromApi = (path) => relative("api", path);
const vitestReport = (tmp, name) => ["--reporter=default", "--reporter=json", `--outputFile.json=${join(tmp, name)}`];
const ruff = (...args) => ["uv", "run", "-q", "ruff", ...args];

/**
 * Whether cspell.json's `files` take in `path`, less its `ignorePaths`.
 * @param {string} path
 * @param {{ files: string[], ignorePaths: string[] }} config
 */
export function spelled(path, { files, ignorePaths }) {
  return files.some((glob) => matchesGlob(path, glob)) && !ignorePaths.some((glob) => matchesGlob(path, glob));
}

/**
 * The checks, in `npm run verify`'s order. `scope` left out means "app" (code-changed.mjs); a check
 * without `files` looks at the whole project, and one whose pick is empty is skipped. The `heavy`
 * ones, gigabytes each, run one at a time, under the lock off CI (commit-lock.mjs).
 */
export const CHECKS = [
  {
    name: "spell",
    scope: "always",
    files: (staged) => staged.filter((path) => spelled(path, CSPELL)),
    commands: (files) => [[bin("cspell"), "--no-progress", "--no-summary", "--no-must-find-files", ...files]],
    parse: located,
  },
  { name: "node-modules", scope: "always", commands: () => [npmRun("node-modules")], parse: located },
  {
    name: "format",
    scope: ["app", "extension"],
    files: (staged) => staged.filter((path) => PRETTIER_FILES.test(path)),
    commands: (files) => [[bin("prettier"), "--list-different", "--ignore-unknown", "--no-error-on-unmatched-pattern", ...files]],
    parse: prettierErrors,
  },
  { name: "tokens", scope: ["app", "extension"], commands: () => [npmRun("tokens")], parse: located },
  { name: "stories", commands: () => [npmRun("stories")], parse: located },
  {
    name: "ruff",
    files: (staged) => staged.filter((path) => PYTHON_FILES.test(path)),
    cwd: "api",
    commands: (files) => [
      ruff("check", "--output-format", "concise", ...files.map(fromApi)),
      ruff("format", "--check", "--output-format", "concise", ...files.map(fromApi)),
    ],
    parse: ({ output }) => located({ output, base: "api" }),
  },
  {
    // scripts/check-comments.py picks the files it checks: those ESLint doesn't lint.
    name: "comments",
    scope: ["app", "extension"],
    files: (staged) => staged,
    cwd: "api",
    commands: (files) => [["uv", "run", "-q", "python", "../scripts/check-comments.py", ...files]],
    parse: located,
  },
  {
    name: "pytest",
    report: "pytest.xml",
    commands: (_, tmp) => [npmRun("test:api:unit", `--junitxml=${join(tmp, "pytest.xml")}`, "-o", "junit_family=xunit1")],
    parse: pytestErrors,
  },
  { name: "openapi", commands: () => [npmRun("openapi", "--check")], parse: openapiErrors },
  { name: "tsc", commands: () => [npmRun("typecheck", "--pretty", "false")], parse: tscErrors },
  {
    name: "eslint",
    scope: ["app", "extension"],
    files: (staged) => staged.filter((path) => ESLINT_FILES.test(path)),
    report: "eslint.json",
    commands: (files, tmp) => [
      [bin("eslint"), "--max-warnings", "0", "--no-warn-ignored", "--format", "json", "--output-file", join(tmp, "eslint.json"), ...files],
    ],
    parse: eslintErrors,
  },
  {
    name: "test",
    heavy: true,
    report: "test.json",
    commands: (_, tmp) => [npmRun("test", ...vitestReport(tmp, "test.json"))],
    parse: vitestErrors,
  },
  {
    name: "extension",
    scope: "extension",
    report: "extension.json",
    commands: (_, tmp) => [npmRun("test:extension", ...vitestReport(tmp, "extension.json"))],
    parse: vitestErrors,
  },
  {
    name: "test-storybook",
    heavy: true,
    report: "test-storybook.json",
    snapshots: true,
    commands: (_, tmp) => [npmRun("test-storybook", ...vitestReport(tmp, "test-storybook.json"))],
    parse: vitestErrors,
  },
];

// Parsers: each takes { output, report, partial } and returns one `file:line: message` per error,
// file paths from the repo root.

const LOCATED = /^(?<file>[^\s:]+):(?<line>\d+)(?::\d+)?(?::|\s+-)?\s+(?<message>.+)$/;
const FILE_ONLY = /^(?<file>[^\s:]+\.\w+): (?<message>.+)$/;

/**
 * Errors from a tool that already prints one per line, `file:line[:col]: message` or `file: message`
 * (cspell, Ruff, the design-token and stories checks). `base`: the folder the tool's paths start from.
 * @param {{ output: string, base?: string }} run
 */
export function located({ output, base = "." }) {
  return lines(output).flatMap((line) => {
    const match = LOCATED.exec(line) ?? FILE_ONLY.exec(line);
    return match ? [`${join(base, match.groups.file)}:${match.groups.line ?? 1}: ${match.groups.message}`] : [];
  });
}

const PRETTIER_ERROR = /^\[error\] (?<file>[^\s:]+): (?<message>.*?)(?: \((?<line>\d+):\d+\))?$/;

/**
 * Prettier's --list-different: a file per line it would change, and `[error] file: message (line:col)`
 * for one it can't parse.
 * @param {{ output: string, partial?: Set<string> }} run `partial`: staged files with unstaged changes too
 */
export function prettierErrors({ output, partial = new Set() }) {
  return lines(output).flatMap((line) => {
    const error = PRETTIER_ERROR.exec(line);
    if (error) return [`${error.groups.file}:${error.groups.line ?? 1}: ${error.groups.message}`];
    if (line.startsWith("[") || /\s/.test(line)) return [];
    const left = partial.has(line) ? "; it has unstaged changes, so the hook left it to you" : "";
    return [`${line}:1: not formatted: run npm run format${left}`];
  });
}

const TSC = /^(?<file>.+?)\((?<line>\d+),\d+\): error (?<message>.+)$/;

/**
 * tsc --pretty false: `file(line,col): error TS1234: message`, with indented follow-on lines.
 * @param {{ output: string }} run
 */
export function tscErrors({ output }) {
  return lines(output).flatMap((line) => {
    const match = TSC.exec(line);
    return match ? [`${match.groups.file}:${match.groups.line}: ${match.groups.message}`] : [];
  });
}

/**
 * ESLint's JSON report: every message, warnings too, as the lint script allows none.
 * @param {{ report: string | null }} run
 */
export function eslintErrors({ report }) {
  if (!report) return [];
  return JSON.parse(report).flatMap((file) =>
    file.messages.map((message) => {
      const rule = message.ruleId ? ` (${message.ruleId})` : "";
      return `${relative(ROOT, file.filePath)}:${message.line ?? 1}: ${oneLine(message.message)}${rule}`;
    }),
  );
}

/**
 * Vitest's JSON report: each failing test at its line in its test file, each file that failed to
 * run, and each coverage floor missed.
 * @param {{ output: string, report: string | null }} run
 */
export function vitestErrors({ output, report }) {
  const tests = report ? JSON.parse(report).testResults.flatMap(fileFailures) : [];
  return [...tests, ...coverageErrors(output, /Coverage for .+ does not meet .*threshold.*/, "vitest.config.mts", "thresholds:")];
}

/** One test file's failures from Vitest's JSON report. */
function fileFailures(file) {
  const path = relative(ROOT, file.name);
  const failed = file.assertionResults.filter((test) => test.status === "failed");
  if (failed.length === 0) return file.status === "failed" ? [`${path}:1: ${firstLine(file.message) || "failed"}`] : [];
  return failed.map((test) => {
    const message = test.failureMessages[0] ?? "";
    return `${path}:${lineIn(message, file.name)}: ${test.fullName} — ${firstLine(message)}`;
  });
}

/** The line in `file` that a stack trace first points at, or 1. */
function lineIn(stack, file) {
  const at = stack.indexOf(`${file}:`);
  return (at >= 0 && Number.parseInt(stack.slice(at + file.length + 1), 10)) || 1;
}

const TESTCASE = /<testcase\b(?<attributes>[^>]*?)(?:\/>|>(?<body>[\s\S]*?)<\/testcase>)/g;
const FAILURE = /<(?:failure|error)\b[^>]*?message="(?<message>[^"]*)"/;

/**
 * pytest's JUnit report (xunit1, which gives each test's file and line): each failing or erroring
 * test, and the coverage floor if missed.
 * @param {{ output: string, report: string | null }} run
 */
export function pytestErrors({ output, report }) {
  const tests = [...(report ?? "").matchAll(TESTCASE)].flatMap(({ groups }) => caseFailure(groups.attributes, groups.body ?? ""));
  return [...tests, ...coverageErrors(output, /Required test coverage of .+ not reached.*/, "package.json", '"test:api:unit"')];
}

/** A JUnit test case's failure, if it has one. */
function caseFailure(attributes, body) {
  const failure = FAILURE.exec(body);
  if (!failure) return [];
  const attribute = (name) => new RegExp(String.raw`\b${name}="([^"]*)"`).exec(attributes)?.[1];
  const file = attribute("file");
  // xunit1's line counts from 0.
  const where = file ? `api/${file}:${Number(attribute("line") ?? 0) + 1}` : "api/tests:1";
  return [`${where}: ${unescapeXml(attribute("name") ?? "")} — ${firstLine(unescapeXml(failure.groups.message))}`];
}

/**
 * The OpenAPI check prints a diff, then what to do on its last line.
 * @param {{ output: string }} run
 */
export function openapiErrors({ output }) {
  const last = lines(output).at(-1);
  return last ? [`api/openapi.json:1: ${last}`] : [];
}

/** Coverage floors missed, at the line of `file` that holds them. */
function coverageErrors(output, pattern, file, needle) {
  const line =
    readFileSync(join(ROOT, file), "utf8")
      .split("\n")
      .findIndex((text) => text.includes(needle)) + 1 || 1;
  return lines(output).flatMap((text) => {
    const match = pattern.exec(text);
    return match ? [`${file}:${line}: ${match[0]}`] : [];
  });
}

function lines(text) {
  return text
    .split("\n")
    .map((line) => line.trimEnd())
    .filter(Boolean);
}

function firstLine(text = "") {
  return text.trim().split("\n")[0] ?? "";
}

function oneLine(text) {
  return text.replace(/\s*\n\s*/g, " ");
}

function unescapeXml(text) {
  const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  return text.replace(/&(#\d+|amp|lt|gt|quot|apos);/g, (_, name) =>
    name.startsWith("#") ? String.fromCharCode(Number(name.slice(1))) : entities[name],
  );
}

/**
 * What the hook prints for a failing check: a line naming it, its error count, and its log, then its
 * first two errors.
 * @param {{ name: string, errors: string[], log: string }} result
 */
export function failureBlock({ name, errors, log }) {
  const files = new Set(errors.map((error) => /^([^\s:]+):\d+: /.exec(error)?.[1]).filter(Boolean));
  const count = `${errors.length} error${errors.length === 1 ? "" : "s"}`;
  const where = files.size > 0 ? ` in ${files.size} file${files.size === 1 ? "" : "s"}` : "";
  const shown = errors.slice(0, 2).map((error) => `  ${error.length > SUMMARY_WIDTH ? `${error.slice(0, SUMMARY_WIDTH - 1)}…` : error}`);
  return [`${name}: ${count}${where} — full log: ${log}`, ...shown].join("\n");
}

/**
 * The errors a failing run reports: what `parse` finds, or its last two lines when it finds none.
 * @param {{ code: number, output: string }} run
 * @param {string[]} parsed
 */
export function errorsOf({ code, output }, parsed) {
  if (code === 0) return [];
  if (parsed.length > 0) return parsed;
  const tail = lines(output).slice(-2);
  return tail.length > 0 ? tail : [`exited with code ${code}, printing nothing`];
}

/**
 * summary.log: a line per check with its duration and peak memory, then the commit's.
 * @param {{ name: string, ms: number, kb: number }[]} results
 * @param {{ ms: number, kb: number }} total
 */
export function summaryLines(results, total) {
  const line = (name, ms, kb) =>
    `${name.padEnd(15)} ${`${(ms / 1000).toFixed(1)}s`.padStart(7)}  peak ${kb > 0 ? formatKb(kb).padStart(7) : "not sampled (under 0.5s)"}`;
  return [...results.map(({ name, ms, kb }) => line(name, ms, kb)), line("total", total.ms, total.kb)];
}

// Running.

/**
 * Whether a check runs for a commit that touches `touched` (scripts/code-changed.mjs), by its scope.
 * @param {{ scope?: string | string[] }} check "always", "app" (the default), "extension", or a list
 * @param {Record<string, boolean>} touched
 */
export function checkRuns({ scope = "app" }, touched) {
  return scope === "always" || [scope].flat().some((part) => touched[part]);
}

const ENV = { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" };

/** The sampler of the checks' memory while main() runs. */
let memory;

/**
 * Runs `command`, resolving its exit code and everything it printed, stdout and stderr interleaved.
 * `peak.kb` rises to the highest memory its process tree used.
 */
function capture(command, { cwd = ROOT, env = ENV, peak = { kb: 0 } } = {}) {
  return new Promise((resolve) => {
    const chunks = [];
    const child = spawn(command[0], command.slice(1), { cwd, env });
    if (child.pid) memory?.track(child.pid, peak);
    child.on("close", () => memory?.untrack(child.pid));
    child.stdout.on("data", (chunk) => chunks.push(chunk));
    child.stderr.on("data", (chunk) => chunks.push(chunk));
    child.on("error", (error) => resolve({ code: 127, output: `${error.message}\n` }));
    child.on("close", (code) => resolve({ code: code ?? 1, output: Buffer.concat(chunks).toString() }));
  });
}

/** Runs each command in turn; the run fails if any does. */
async function runAll(commands, options) {
  let output = "";
  let code = 0;
  for (const command of commands) {
    const result = await capture(command, options);
    output += `$ ${command.join(" ")}\n${result.output}\n`;
    code ||= result.code;
  }
  return { code, output };
}

function writeLog(name, text) {
  const log = join(LOG_DIR, `${name}.log`);
  writeFileSync(join(ROOT, log), text);
  return log;
}

/**
 * Runs one check; resolves its name, its errors, its log's path, whether it failed, how long it took,
 * and its peak memory in KB.
 */
async function runCheck(check, { staged, partial, tmp }) {
  const started = Date.now();
  const peak = { kb: 0 };
  const files = check.files?.(staged);
  const run = files?.length === 0 ? { code: 0, output: "No staged files to check.\n" } : await runChecked(check, files ?? [], tmp, peak);
  const report = check.report && existsSync(join(tmp, check.report)) ? readFileSync(join(tmp, check.report), "utf8") : null;
  const errors = errorsOf(run, run.code === 0 ? [] : check.parse({ output: run.output, report, partial }));
  const footer = errors.length > 0 ? `\n${errors.length} error(s), one per line:\n${errors.join("\n")}\n` : "";
  const log = writeLog(check.name, run.output + footer);
  return { name: check.name, errors, failed: run.code !== 0, log, ms: Date.now() - started, kb: peak.kb };
}

/** Runs a check's commands; the story tests also retake the Pages pictures. */
async function runChecked(check, files, tmp, peak) {
  const options = { cwd: join(ROOT, check.cwd ?? "."), env: ENV, peak };
  if (!check.snapshots) return runAll(check.commands(files, tmp), options);
  const started = Date.now();
  const pictures = join(tmp, "snapshots.txt");
  const run = await runAll(check.commands(files, tmp), { ...options, env: { ...ENV, SNAPSHOTS_LOG: pictures } });
  if (run.code !== 0) return run;
  const settled = settleSnapshots(pictures, { seconds: Math.round((Date.now() - started) / 1000) });
  return "problem" in settled
    ? { code: 1, output: `${run.output}${settled.problem}\n` }
    : { code: 0, output: `${run.output}${settled.summary}\n` };
}

/**
 * ESLint's --fix, Prettier, and Ruff's formatter on `files`, which the hook then stages again.
 * @returns {Promise<string>} what they printed, for fix.log
 */
async function fix(files) {
  const linted = files.filter((path) => ESLINT_FILES.test(path));
  const pretty = files.filter((path) => PRETTIER_FILES.test(path));
  const python = files.filter((path) => PYTHON_FILES.test(path));
  const fixers = [
    linted.length > 0 && [bin("eslint"), "--fix", "--no-warn-ignored", ...linted],
    pretty.length > 0 && [
      bin("prettier"),
      "--write",
      "--log-level",
      "warn",
      "--ignore-unknown",
      "--no-error-on-unmatched-pattern",
      ...pretty,
    ],
  ].filter(Boolean);
  let { output } = await runAll(fixers, {});
  if (python.length > 0) output += (await runAll([ruff("format", ...python.map(fromApi))], { cwd: join(ROOT, "api") })).output;
  const touched = [...new Set([...linted, ...pretty, ...python])];
  // --force: every file here is already staged, and one .gitignore covers (say, in node_modules) would
  // otherwise stop the hook with git's error instead of the node-modules check's.
  if (touched.length > 0) execFileSync("git", ["add", "--force", "--", ...touched], { cwd: ROOT });
  return output || "Nothing to fix.\n";
}

/** Runs `work` on each item, `size` at a time, resolving the results in the items' order. */
async function pool(items, size, work) {
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
  return results;
}

/**
 * Runs `checks`, `jobs` at a time: the heavy ones in one turn of their own, one after another, inside
 * `locked`; the rest share the other turns. Resolves `run`'s results in the checks' order.
 * @template {{ name: string, heavy?: boolean }} Check
 * @template {{ name: string }} Result
 * @param {Check[]} checks
 * @param {{ jobs: number, run: (check: Check) => Promise<Result>, locked?: (work: () => Promise<Result[]>) => Promise<Result[]> }} options
 */
export async function runChecks(checks, { jobs, run, locked = (work) => work() }) {
  const heavy = checks.filter((check) => check.heavy);
  const light = checks.filter((check) => !check.heavy);
  const done = (
    await Promise.all([pool(light, Math.max(1, jobs - 1), run), heavy.length > 0 ? locked(() => pool(heavy, 1, run)) : []])
  ).flat();
  return checks.map((check) => done.find((result) => result.name === check.name));
}

/** Runs `work` holding the commit lock, except on CI, where each job has its own machine. */
async function lockedWhile(work) {
  if (process.env.CI) return work();
  const release = await acquireLock(lockPath(ROOT), { worktree: ROOT, onWait: (line) => console.log(line) });
  try {
    return await work();
  } finally {
    release();
  }
}

function gitFiles(...args) {
  return execFileSync("git", [...args, "-z"], { cwd: ROOT, encoding: "utf8" })
    .split("\0")
    .filter(Boolean);
}

async function main() {
  const started = Date.now();
  const staged = gitFiles("diff", "--cached", "--name-only", "--diff-filter=ACMR");
  const partial = new Set(gitFiles("diff", "--name-only"));
  // Deletions included, so deleting code is never docs-only.
  const touched = changes(gitFiles("diff", "--cached", "--name-only"));
  rmSync(join(ROOT, LOG_DIR), { recursive: true, force: true });
  mkdirSync(join(ROOT, LOG_DIR));
  const tmp = mkdtempSync(join(tmpdir(), "pre-commit-"));
  memory = watchMemory(process.pid);
  let results = [];
  try {
    if (touched.app) writeLog("fix", await fix(staged.filter((path) => !partial.has(path))));
    const checks = CHECKS.filter((check) => checkRuns(check, touched));
    results = await runChecks(checks, { jobs: JOBS, run: (check) => runCheck(check, { staged, partial, tmp }), locked: lockedWhile });
    const failed = results.filter((result) => result.failed);
    if (failed.length > 0) {
      console.error(failed.map(failureBlock).join("\n"));
      return 1;
    }
    console.log(`pre-commit: ok (${Math.round((Date.now() - started) / 1000)}s)`);
    return 0;
  } finally {
    const total = { ms: Date.now() - started, kb: memory.stop() };
    writeFileSync(join(ROOT, LOG_DIR, "summary.log"), `${summaryLines(results, total).join("\n")}\n`);
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.exitCode = await main();
}
