#!/usr/bin/env node
// Names the running Claude Code session, as /rename does: appends a custom-title entry to the
// session's transcript. The pick-up-ticket skill runs it as `npm run name-session -- "BIG-n: …"`.
// A failure prints one line and exits 0, so it never stops a pick-up.
import { appendFileSync, existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * The transcript of a session: `<projectsDir>/<project>/<sessionId>.jsonl`. The project folder is
 * named after the directory the session started in, so every project folder is searched.
 * @param {string} projectsDir Claude Code's projects folder
 * @param {string} sessionId
 * @returns {string | undefined}
 */
export function findTranscript(projectsDir, sessionId) {
  if (!existsSync(projectsDir)) return undefined;
  return readdirSync(projectsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(projectsDir, entry.name, `${sessionId}.jsonl`))
    .find((path) => existsSync(path));
}

/**
 * The transcript line that names a session, the same one /rename writes.
 * @param {string} title
 * @param {string} sessionId
 */
export function customTitleEntry(title, sessionId) {
  return `${JSON.stringify({ type: "custom-title", customTitle: title, sessionId })}\n`;
}

/**
 * Names the session, or returns why it couldn't.
 * @param {{ title: string, sessionId: string | undefined, projectsDir: string }} options
 * @returns {{ named: string } | { problem: string }}
 */
export function nameSession({ title, sessionId, projectsDir }) {
  const name = title.trim();
  if (!name) return { problem: 'no name given: npm run name-session -- "BIG-n: short phrase"' };
  if (!sessionId) return { problem: "CLAUDE_CODE_SESSION_ID is not set, so this is not a Claude Code session" };
  const transcript = findTranscript(projectsDir, sessionId);
  if (!transcript) return { problem: `no transcript for session ${sessionId} under ${projectsDir}` };
  appendFileSync(transcript, customTitleEntry(name, sessionId));
  return { named: name };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = nameSession({
    title: process.argv.slice(2).join(" "),
    sessionId: process.env.CLAUDE_CODE_SESSION_ID,
    projectsDir: join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"), "projects"),
  });
  console.log("named" in result ? `Session named "${result.named}".` : `Session not named: ${result.problem}.`);
}
