// Vercel's ignored build step (vercel.json's `ignoreCommand`): a push to main touching only
// extension/ deploys neither the app nor the API. It exits 0 to skip, and runs in the project's
// root: the repo's for the app, api/ for the API.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const ROOT = resolve(import.meta.dirname, "../..");
const PROJECTS = { app: ".", api: "api" } as const;
const ignoreCommand = (project: string) =>
  (JSON.parse(readFileSync(join(ROOT, project, "vercel.json"), "utf8")) as { ignoreCommand: string }).ignoreCommand;

// Without git's own variables: inside the pre-commit hook GIT_DIR and GIT_INDEX_FILE point at this
// checkout, and the scratch repo's commits would land on the branch being committed.
const env: NodeJS.ProcessEnv = { ...process.env };
for (const name of Object.keys(env).filter((name) => name.startsWith("GIT_"))) delete env[name];

/** The repo a test works in: the last newRepo(). */
let repo: string;
const repos: string[] = [];
/** A new, empty repo in a folder of its own, which afterEach removes. */
function newRepo() {
  repo = mkdtempSync(join(tmpdir(), "vercel-ignore-"));
  repos.push(repo);
  git("init", "-q");
}
const git = (...args: string[]) => execFileSync("git", args, { cwd: repo, encoding: "utf8", env });
function commit(...files: string[]) {
  for (const file of files) {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), `${file} ${Math.random()}\n`);
  }
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", files.join(" "));
}
/** Whether Vercel would build the project for the last commit. */
function builds(project: keyof typeof PROJECTS) {
  const run = spawnSync("sh", ["-c", ignoreCommand(PROJECTS[project])], { cwd: join(repo, PROJECTS[project]), env });
  return run.status !== 0;
}

const BASE = ["package.json", "api/index.py", "extension/manifest.json"];
beforeEach(() => {
  newRepo();
  commit(...BASE);
});
afterEach(() => {
  for (const folder of repos.splice(0)) rmSync(folder, { recursive: true, force: true });
});

describe.each(Object.keys(PROJECTS) as (keyof typeof PROJECTS)[])("the %s project", (project) => {
  it("skips a commit only under extension/", () => {
    commit("extension/src/popup.js", "extension/README.md");
    expect(builds(project)).toBe(false);
  });

  it("builds a commit that changes the app", () => {
    commit("extension/src/popup.js", "src/app/page.tsx");
    expect(builds(project)).toBe(true);
  });

  it("builds a commit that changes the API", () => {
    commit("api/app/main.py");
    expect(builds(project)).toBe(true);
  });

  it("builds when there is no parent to compare with", () => {
    // A fresh folder: deleting .git and running git init again in the same one failed on CI's
    // runner with "could not parse HEAD".
    newRepo();
    commit(...BASE, "extension/src/popup.js");
    expect(builds(project)).toBe(true);
  });
});
