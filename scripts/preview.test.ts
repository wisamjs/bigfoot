import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { AUTH_PROXY_HOST, commentBody, decide, LABEL, MARKER, schemaFor, withChanges } from "./preview.mjs";

const REPO = "owner/bigfoot";

function event(action: string, { labels = [] as string[], label = "", state = "open", fork = false } = {}) {
  return {
    action,
    ...(label ? { label: { name: label } } : {}),
    repository: { full_name: REPO },
    pull_request: {
      number: 7,
      state,
      labels: labels.map((name) => ({ name })),
      head: { repo: { full_name: fork ? "someone/bigfoot" : REPO } },
    },
  };
}

describe("decide", () => {
  it("deploys when the label is added to an open PR", () => {
    expect(decide(event("labeled", { label: LABEL, labels: [LABEL] }))).toBe("deploy");
  });

  it("ignores other labels, even on a labelled PR", () => {
    expect(decide(event("labeled", { label: "bug", labels: [LABEL, "bug"] }))).toBe("none");
    expect(decide(event("unlabeled", { label: "bug", labels: [LABEL] }))).toBe("none");
  });

  it("deploys each push and reopening only while the label is on", () => {
    expect(decide(event("synchronize", { labels: [LABEL] }))).toBe("deploy");
    expect(decide(event("reopened", { labels: [LABEL] }))).toBe("deploy");
    expect(decide(event("synchronize"))).toBe("none");
    expect(decide(event("reopened", { labels: ["bug"] }))).toBe("none");
  });

  it("cleans up when the label comes off, or a labelled PR closes or merges", () => {
    expect(decide(event("unlabeled", { label: LABEL }))).toBe("cleanup");
    expect(decide(event("closed", { labels: [LABEL], state: "closed" }))).toBe("cleanup");
    expect(decide(event("closed", { state: "closed" }))).toBe("none");
  });

  it("doesn't deploy a label added to a closed PR", () => {
    expect(decide(event("labeled", { label: LABEL, labels: [LABEL], state: "closed" }))).toBe("none");
  });

  it("never acts for a fork", () => {
    expect(decide(event("labeled", { label: LABEL, labels: [LABEL], fork: true }))).toBe("none");
    expect(decide(event("synchronize", { labels: [LABEL], fork: true }))).toBe("none");
  });

  it("ignores other actions", () => {
    expect(decide(event("edited", { labels: [LABEL] }))).toBe("none");
  });
});

describe("withChanges", () => {
  it("deploys nothing for a PR without app changes", () => {
    expect(withChanges("deploy", ["README.md", "extension/src/popup.js"])).toBe("no-app");
    expect(withChanges("deploy", ["src/app/page.tsx"])).toBe("deploy");
  });

  it("still cleans up whatever the PR changes", () => {
    expect(withChanges("cleanup", ["README.md"])).toBe("cleanup");
  });
});

describe("commentBody", () => {
  it("starts with the marker, so the next run edits the same comment", () => {
    const states = [
      commentBody({ state: "deployed", url: "https://a.vercel.app", apiUrl: "https://b.vercel.app", sha: "abc", pr: 7 }),
      commentBody({ state: "failed", sha: "abc", runUrl: "https://github.com/run/1" }),
      commentBody({ state: "deleted", pr: 7 }),
      commentBody({ state: "no-app" }),
    ];
    for (const body of states) expect(body.startsWith(MARKER)).toBe(true);
  });

  it("names the Preview, its commit, its API, and its data", () => {
    const body = commentBody({ state: "deployed", url: "https://a.vercel.app", apiUrl: "https://b.vercel.app", sha: "abc123", pr: 7 });
    expect(body).toContain("https://a.vercel.app");
    expect(body).toContain("abc123");
    expect(body).toContain("https://b.vercel.app");
    expect(body).toContain("`preview_pr_7`");
  });

  it("links a failed deploy to its run", () => {
    expect(commentBody({ state: "failed", sha: "abc", runUrl: "https://github.com/run/1" })).toContain("(https://github.com/run/1)");
  });
});

describe("schemaFor", () => {
  it("matches the only schemas scripts/db-status.py accepts", () => {
    expect(schemaFor(42)).toMatch(/^preview_pr_[1-9][0-9]*$/);
  });
});

// The workflow itself: the repo is public, so its runs must never see a fork's code with secrets.
type Step = { run?: string; env?: Record<string, string>; with?: Record<string, string> };
type Job = { if?: string; needs?: string; concurrency?: { group: string; "cancel-in-progress": boolean }; steps: Step[] };
const workflowText = readFileSync(resolve(import.meta.dirname, "../.github/workflows/preview.yml"), "utf8");
const workflow = parse(workflowText) as { on: Record<string, { types: string[] }>; jobs: Record<string, Job> };

describe("preview.yml", () => {
  it("runs on pull_request, never pull_request_target", () => {
    expect(Object.keys(workflow.on)).toEqual(["pull_request"]);
    expect(workflow.on.pull_request.types).toEqual(["labeled", "unlabeled", "synchronize", "reopened", "closed"]);
  });

  it("deploys and cleans up one at a time per PR, a newer run cancelling an older one", () => {
    for (const name of ["deploy", "cleanup"]) {
      expect(workflow.jobs[name].concurrency).toEqual({
        group: "preview-${{ github.event.pull_request.number }}",
        "cancel-in-progress": true,
      });
    }
  });

  it("gives sign-in the proxy address the comment and runbook use", () => {
    expect(workflowText).toContain(`https://${AUTH_PROXY_HOST}/api/auth`);
  });
});

describe("vercel.json", () => {
  it.each([".", "api"])("in %s keeps Git deployments off for every branch but main", (project) => {
    const config = JSON.parse(readFileSync(resolve(import.meta.dirname, "..", project, "vercel.json"), "utf8")) as {
      git: { deploymentEnabled: Record<string, boolean> };
    };
    expect(config.git.deploymentEnabled).toEqual({ "**": false, main: true });
  });
});
