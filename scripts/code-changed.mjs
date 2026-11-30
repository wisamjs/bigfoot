#!/usr/bin/env node
// Says whether a change touches more than `.md` files: no when every changed file is a `.md` file,
// yes for anything else (and for an empty list). This is the one definition of a docs-only change.
// A docs-only PR skips CI's code checks and the owner's review gate, and a docs-only commit runs only
// the spelling check (scripts/pre-commit.mjs). Nothing but spelling reads a `.md` file, so nothing
// else can fail on one.
// Run by the `classify` job in .github/workflows/ci.yml: changed paths on stdin, one per line;
// prints `code=true` or `code=false`, ready to append to $GITHUB_OUTPUT.

import { posix } from "node:path";

/** True when the path, once `.` and `..` are resolved, stays in the repo and ends in `.md`. */
export function isDoc(path) {
  const clean = posix.normalize(path.trim());
  if (clean === ".." || clean.startsWith("../") || clean.startsWith("/")) return false;
  return clean.endsWith(".md") && !clean.endsWith("/");
}

/** True unless the list is non-empty and every path is a `.md` file. A renamed file must be
 * listed under both its old and new path, so moving code into a `.md` name still counts as code. */
export function codeChanged(paths) {
  return paths.length === 0 || !paths.every(isDoc);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  const paths = input.split("\n").filter((line) => line.trim() !== "");
  console.log(`code=${codeChanged(paths)}`);
}
