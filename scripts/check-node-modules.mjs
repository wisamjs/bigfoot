#!/usr/bin/env node
// Fails when git tracks a file inside a node_modules folder, at any depth, and names each one. A
// merge once committed 1,908 files from a stale extension/node_modules and nothing noticed (BIG-320).
// .gitignore keeps new ones out, but not one added with `git add -f` or tracked before it.
// Reads the index, so a staged file counts. Run by the pre-commit checks and CI's fast-checks.
import { execFileSync } from "node:child_process";

/**
 * The tracked paths that sit inside a node_modules folder, each as `path:1: message`.
 * @param {string[]} paths what `git ls-files` lists
 */
export function trackedNodeModules(paths) {
  return paths
    .filter((path) => path.split("/").slice(0, -1).includes("node_modules"))
    .map((path) => `${path}:1: tracked inside a node_modules folder: untrack it with git rm -r --cached`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const paths = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
    .split("\0")
    .filter(Boolean);
  const problems = trackedNodeModules(paths);
  if (problems.length > 0) {
    console.error(`${problems.join("\n")}\n\n${problems.length} file(s) tracked inside node_modules.`);
    process.exit(1);
  }
}
