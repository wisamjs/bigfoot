#!/usr/bin/env node
// The `preview` label's workflow (.github/workflows/preview.yml, docs/runbooks/vercel.md): what a PR
// event asks for, and the one PR comment that names the latest Preview. Commands: decide, comment <state>.
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { changes } from "./code-changed.mjs";

// cspell:ignore labeled unlabeled -- GitHub's own event names.
export const LABEL = "preview";

/** Starts the PR comment this script keeps up to date, so each run finds it again. */
export const MARKER = "<!-- bigfoot-preview -->";

/** The fixed address every Preview's Google sign-in returns through (Auth.js's redirect proxy). */
export const AUTH_PROXY_HOST = "bigfoot-preview-auth.vercel.app";

/** A PR's Preview data in the dev database (scripts/db-status.py --schema). */
export const schemaFor = (pr) => `preview_pr_${pr}`;

/**
 * @typedef {{ name: string }} Label
 * @typedef {{ action: string, label?: Label, repository: { full_name: string },
 *   pull_request: { number: number, state: string, labels: Label[], head: { repo: { full_name: string } | null } } }} PullRequestEvent
 */

/**
 * What a pull_request event asks for: `deploy` the head commit, `cleanup` the PR's data, or `none`.
 * A PR from a fork never deploys: its runs get no secrets.
 * @param {PullRequestEvent} event
 * @returns {"deploy" | "cleanup" | "none"}
 */
export function decide(event) {
  const pr = event.pull_request;
  if (pr.head.repo?.full_name !== event.repository.full_name) return "none";
  const labelled = pr.labels.some((label) => label.name === LABEL);
  const aboutLabel = event.label?.name === LABEL;
  /** Each action's condition, and what it asks for when that holds. */
  const asks = {
    labeled: [aboutLabel && pr.state === "open", "deploy"],
    unlabeled: [aboutLabel, "cleanup"],
    synchronize: [labelled, "deploy"],
    reopened: [labelled, "deploy"],
    closed: [labelled, "cleanup"],
  };
  const [holds, ask] = Object.hasOwn(asks, event.action) ? asks[event.action] : [false, "none"];
  return holds ? ask : "none";
}

/**
 * A deploy for a PR that changes no app code (only docs or the extension) deploys nothing.
 * @param {"deploy" | "cleanup" | "none"} decision
 * @param {string[]} paths
 * @returns {"deploy" | "cleanup" | "none" | "no-app"}
 */
export function withChanges(decision, paths) {
  return decision === "deploy" && !changes(paths).app ? "no-app" : decision;
}

/**
 * @typedef {{ state: "deployed", url: string, apiUrl: string, sha: string, pr: number }
 *   | { state: "failed", sha: string, runUrl: string }
 *   | { state: "deleted", pr: number }
 *   | { state: "no-app" }} CommentState
 */

/**
 * @param {CommentState} comment
 * @returns {string}
 */
export function commentBody(comment) {
  const stop = `Remove the \`${LABEL}\` label to stop deploying and delete this Preview's data.`;
  switch (comment.state) {
    case "deployed":
      return [
        MARKER,
        `**Preview:** ${comment.url}`,
        "",
        `Built from ${comment.sha}, calling the API deployed from the same commit (${comment.apiUrl}), with its own data (\`${schemaFor(comment.pr)}\`). Sign in with Google as on Production.`,
        "",
        stop,
      ].join("\n");
    case "failed":
      return [
        MARKER,
        `**Preview deploy failed** for ${comment.sha}: [the run](${comment.runUrl}) says why. An earlier Preview, if any, still serves its own commit.`,
        "",
        stop,
      ].join("\n");
    case "deleted":
      return [
        MARKER,
        `**Preview data deleted** (\`${schemaFor(comment.pr)}\`). The last deployment may stay up, but it can no longer read or write anything. Add the \`${LABEL}\` label again for a fresh Preview.`,
      ].join("\n");
    case "no-app":
      return [MARKER, "**No Preview:** this PR changes no app code (only docs or the Chrome extension), so nothing was deployed."].join(
        "\n",
      );
  }
}

/** Edits this script's comment on the PR, or adds it when there is none yet. */
function upsertComment(repo, pr, body) {
  const gh = (...args) => execFileSync("gh", ["api", ...args], { encoding: "utf8" });
  const ids = gh(`repos/${repo}/issues/${pr}/comments`, "--paginate", "--jq", `.[] | select(.body | startswith("${MARKER}")) | .id`)
    .split("\n")
    .filter(Boolean);
  if (ids.length) gh("--method", "PATCH", `repos/${repo}/issues/comments/${ids[0]}`, "-f", `body=${body}`);
  else gh("--method", "POST", `repos/${repo}/issues/${pr}/comments`, "-f", `body=${body}`);
}

/** The PR's changed files, renamed ones under both paths, as CI's `classify` lists them. */
function changedPaths(pr) {
  const names = execFileSync("gh", ["pr", "diff", String(pr), "--name-only"], { encoding: "utf8" });
  const diff = execFileSync("gh", ["pr", "diff", String(pr)], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  const renamed = [...diff.matchAll(/^rename from (.+)$/gm)].map((match) => match[1]);
  return [...names.split("\n"), ...renamed].filter((line) => line.trim() !== "");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { env } = process;
  const [command, state] = process.argv.slice(2);
  if (command === "decide") {
    /** @type {PullRequestEvent} */
    const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH ?? "", "utf8"));
    const decision = decide(event);
    const action = decision === "deploy" ? withChanges(decision, changedPaths(event.pull_request.number)) : decision;
    console.log(`action=${action}`);
    if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `action=${action}\nschema=${schemaFor(event.pull_request.number)}\n`);
  } else if (command === "comment" && ["deployed", "failed", "deleted", "no-app"].includes(state ?? "")) {
    const pr = Number(env.PR);
    const comment = /** @type {CommentState} */ ({
      state,
      pr,
      url: env.PREVIEW_URL,
      apiUrl: env.PREVIEW_API_URL,
      sha: env.SHA,
      runUrl: env.RUN_URL,
    });
    upsertComment(env.GITHUB_REPOSITORY, pr, commentBody(comment));
  } else {
    console.error("Usage: node scripts/preview.mjs decide | comment deployed|failed|deleted|no-app");
    process.exit(2);
  }
}
