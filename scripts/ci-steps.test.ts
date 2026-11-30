// CI splits `npm run verify` into jobs (.github/workflows/ci.yml) instead of calling it, so the two
// could drift apart: a step added to `verify` would pass locally and never run in CI.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const ROOT = resolve(import.meta.dirname, "..");
const scripts: Record<string, string> = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8")).scripts;
const workflow = readFileSync(resolve(ROOT, ".github/workflows/ci.yml"), "utf8");

/** The single-line `run:` commands in a workflow. */
function runCommands(yaml: string): string[] {
  return [...yaml.matchAll(/^\s*(?:-\s+)?run:[ \t]*([^\s|>].*?)\s*$/gm)].map((match) => match[1]);
}

const verifySteps = scripts.verify.split("&&").map((step) => step.trim());

describe("npm run verify and CI", () => {
  it("reads each step of verify", () => {
    expect(verifySteps).toContain("npm run spell");
    expect(verifySteps).toContain("npm run test");
  });

  it.each(verifySteps)("CI runs `%s` in some job", (step) => {
    expect(runCommands(workflow)).toContain(step);
  });

  it("CI runs the steps, not verify or check itself", () => {
    expect(runCommands(workflow).filter((command) => /npm run (verify|check)\b/.test(command))).toEqual([]);
  });

  it("keeps `check` as an alias of verify", () => {
    expect(scripts.check).toContain("npm run verify");
    expect(scripts.check).toContain("deprecated");
  });
});

describe("runCommands", () => {
  it("finds list and mapping forms, not block scalars", () => {
    expect(runCommands("steps:\n  - run: npm run a\n  - if: x\n    run: npm run b -- --c\n  - run: |\n      echo d\n")).toEqual([
      "npm run a",
      "npm run b -- --c",
    ]);
  });
});

// A PR of only .md files runs spelling and formatting only (ci.yml, `classify`). Every other job
// that runs on a PR must wait for `classify` and run only when it says `code`, or a new job would
// run on every docs-only PR again.
type Step = { run?: string; if?: string };
type Job = { needs?: string | string[]; if?: string; env?: Record<string, string>; steps?: Step[] };
const jobs: Record<string, Job> = parse(workflow).jobs;
const CODE_GATE = "needs.classify.outputs.code != 'false'";
/** Jobs that decide or gather, so run whatever `classify` says. */
const UNGATED = ["classify", "ci-passed", "review-gate"];
/** The steps a docs-only PR still runs. */
const DOCS_STEPS = ["npm run spell", "npm run format:check"];

const needs = (job: Job) => [job.needs ?? []].flat();
const onPullRequests = (job: Job) => !/github\.event_name == 'push'/.test(job.if ?? "");
const gatedJobs = Object.entries(jobs).filter(([name, job]) => !UNGATED.includes(name) && onPullRequests(job));

describe("a docs-only PR runs no code checks", () => {
  it("finds the jobs to gate", () => {
    expect(gatedJobs.map(([name]) => name)).toContain("unit-tests");
    expect(gatedJobs.map(([name]) => name)).not.toContain("migrations-applied");
  });

  it.each(gatedJobs)("`%s` waits for classify, and still runs on main, where classify is skipped", (_, job) => {
    expect(needs(job)).toContain("classify");
    expect(job.if).toContain("!cancelled()");
  });

  it.each(gatedJobs)("`%s` runs only when classify says code, but for the docs steps", (_, job) => {
    if (job.if?.includes(CODE_GATE)) return;
    expect(job.env?.CODE).toBe(`\${{ ${CODE_GATE} }}`);
    for (const step of job.steps ?? []) {
      if (!step.run) continue;
      if (DOCS_STEPS.includes(step.run)) expect(step.if ?? "").not.toContain("CODE");
      else expect(step.if, step.run).toBe("${{ !cancelled() && env.CODE == 'true' }}");
    }
  });

  it("fails ci-passed when classify fails", () => {
    expect(needs(jobs["ci-passed"])).toContain("classify");
  });

  it("asks for review only when classify says code", () => {
    expect(jobs["review-gate"].if).toBe("needs.classify.outputs.code == 'true'");
  });
});
