#!/usr/bin/env node
// Says what a change touches, the one definition CI and the pre-commit hook share:
// - `code`: anything but `.md` files (and an empty list). A docs-only change skips CI's code checks and
//   the owner's review gate, and a docs-only commit runs only the spelling check and the tracked
//   node_modules check. Nothing but spelling reads a `.md` file, so nothing else can fail on one.
// - `app`: code outside `extension/`: the Bigfoot app and API, and the repo's tooling. Runs every
//   check of `npm run verify`, the extension's tests among them (`npm test`).
// - `extension`: code under `extension/`, the Chrome extension (BIG-306), the CI workflow that tests
//   it, or the API files its contract tests read (extension/src/contract.test.js). Runs the
//   extension's lint, token, and test checks. A change only under `extension/` skips the app's checks, and Vercel's builds
//   (docs/runbooks/vercel.md).
// Run by the `classify` job in .github/workflows/ci.yml: changed paths on stdin, one per line;
// prints `code=…`, `app=…`, and `extension=…`, each `true` or `false`, ready to append to $GITHUB_OUTPUT.
// scripts/pre-commit.mjs imports `changes`.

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
 * What a list of changed paths touches. A renamed file must be listed under both its old and new path,
 * so moving code into a `.md` name, or out of `extension/`, still counts. An empty list counts as
 * everything, so a classifier that sees nothing never skips a check.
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

if (import.meta.url === `file://${process.argv[1]}`) {
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  const paths = input.split("\n").filter((line) => line.trim() !== "");
  for (const [name, value] of Object.entries(changes(paths))) console.log(`${name}=${value}`);
}
