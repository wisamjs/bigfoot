#!/usr/bin/env node
// What a change touches, the one definition CI and the pre-commit hook share. Nothing but spelling
// reads a `.md` file, so a docs-only change skips the code checks, and a change only under
// extension/ skips the app's checks and Vercel's builds (docs/runbooks/vercel.md).

import { posix } from "node:path";

/** The path with `.` and `..` resolved, or null when it leaves the repo. */
function inRepo(path) {
  const clean = posix.normalize(path.trim());
  return clean === ".." || clean.startsWith("../") || clean.startsWith("/") ? null : clean;
}

/** True when the path, once `.` and `..` are resolved, stays in the repo and ends in `.md`. */
export function isDoc(path) {
  const clean = inRepo(path);
  return clean !== null && clean.endsWith(".md") && !clean.endsWith("/");
}

/** True when the path, once resolved, is under `extension/`. */
export function isExtension(path) {
  return inRepo(path)?.startsWith("extension/") ?? false;
}

/** The API files the extension's contract tests read: a change to them runs those tests too. */
const EXTENSION_CONTRACT = new Set(["api/openapi.json", "api/app/auth.py"]);

/** True when a change to the path could break the extension's tests: CI's own files, or the contract's. */
function testsExtension(path) {
  const clean = inRepo(path);
  return clean !== null && (clean.startsWith(".github/") || EXTENSION_CONTRACT.has(clean));
}

/**
 * A renamed file must be listed under both its paths, so moving code into a `.md` name or out of
 * extension/ still counts. An empty list counts as everything, so a classifier never skips a check.
 * @param {string[]} paths
 * @returns {{ code: boolean, app: boolean, extension: boolean }}
 */
export function changes(paths) {
  if (paths.length === 0) return { code: true, app: true, extension: true };
  const code = paths.filter((path) => !isDoc(path));
  return {
    code: code.length > 0,
    app: code.some((path) => !isExtension(path)),
    extension: code.some((path) => isExtension(path) || testsExtension(path)),
  };
}

/**
 * What the command line prints for the paths on its input, one per line: a `name=value` line
 * each, which CI's `classify` job reads as its outputs.
 * @param {string} input
 */
export function report(input) {
  const paths = input.split("\n").filter((line) => line.trim() !== "");
  return Object.entries(changes(paths))
    .map(([name, value]) => `${name}=${value}`)
    .join("\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  console.log(report(input));
}
