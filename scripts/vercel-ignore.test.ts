// Vercel's ignored build step (vercel.json's `ignoreCommand`, BIG-306): a push to main whose changes are all
// under extension/, the Chrome extension, deploys neither the app nor the API. The command exits 0 to skip
// the build and anything else to build, and runs in the project's root directory: the repo's for the app,
// api/ for the API. Run here against a scratch repo.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const ROOT = resolve(import.meta.dirname, "..");
const PROJECTS = { app: ".", api: "api" } as const;
const ignoreCommand = (project: string) =>
  (JSON.parse(readFileSync(join(ROOT, project, "vercel.json"), "utf8")) as { ignoreCommand: string }).ignoreCommand;

// Without git's own variables: inside the pre-commit hook GIT_DIR and GIT_INDEX_FILE point at this
// checkout, and the scratch repo's commits would land on the branch being committed.
const env: NodeJS.ProcessEnv = { ...process.env };
for (const name of Object.keys(env).filter((name) => name.startsWith("GIT_"))) delete env[name];

let repo: string;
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

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "vercel-ignore-"));
  git("init", "-q");
  commit("package.json", "api/index.py", "extension/manifest.json");
});
afterEach(() => rmSync(repo, { recursive: true, force: true }));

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
    rmSync(join(repo, ".git"), { recursive: true });
    git("init", "-q");
    commit("extension/src/popup.js");
    expect(builds(project)).toBe(true);
  });
});
