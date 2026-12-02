import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { customTitleEntry, findTranscript, nameSession } from "./name-session.mjs";

const SESSION = "5133c2af-a9e8-4fab-bd06-90d3b79ecb1e";
let projectsDir: string;

beforeEach(() => {
  projectsDir = mkdtempSync(join(tmpdir(), "name-session-"));
});

afterEach(() => {
  rmSync(projectsDir, { recursive: true, force: true });
});

function transcriptIn(project: string) {
  mkdirSync(join(projectsDir, project));
  const path = join(projectsDir, project, `${SESSION}.jsonl`);
  writeFileSync(path, '{"type":"user"}\n');
  return path;
}

describe("customTitleEntry", () => {
  it("writes the line /rename writes", () => {
    expect(customTitleEntry("BIG-342: session names", SESSION)).toBe(
      `{"type":"custom-title","customTitle":"BIG-342: session names","sessionId":"${SESSION}"}\n`,
    );
  });
});

describe("findTranscript", () => {
  it("finds the session in whichever project folder holds it", () => {
    transcriptIn("-Users-me-bigfoot");
    const path = transcriptIn("-Users-me-bigfoot--claude-worktrees-big-342");
    rmSync(join(projectsDir, "-Users-me-bigfoot"), { recursive: true });
    expect(findTranscript(projectsDir, SESSION)).toBe(path);
  });

  it("finds nothing for another session or a missing folder", () => {
    transcriptIn("-Users-me-bigfoot");
    expect(findTranscript(projectsDir, "other")).toBeUndefined();
    expect(findTranscript(join(projectsDir, "missing"), SESSION)).toBeUndefined();
  });
});

describe("nameSession", () => {
  it("appends the name to the transcript", () => {
    const path = transcriptIn("-Users-me-bigfoot");
    expect(nameSession({ title: " BIG-342: session names ", sessionId: SESSION, projectsDir })).toEqual({
      named: "BIG-342: session names",
    });
    expect(readFileSync(path, "utf8")).toBe(`{"type":"user"}\n${customTitleEntry("BIG-342: session names", SESSION)}`);
  });

  it("says why it couldn't name the session", () => {
    expect(nameSession({ title: "", sessionId: SESSION, projectsDir })).toHaveProperty("problem");
    expect(nameSession({ title: "BIG-1: a", sessionId: undefined, projectsDir })).toEqual({
      problem: "CLAUDE_CODE_SESSION_ID is not set, so this is not a Claude Code session",
    });
    expect(nameSession({ title: "BIG-1: a", sessionId: SESSION, projectsDir })).toEqual({
      problem: `no transcript for session ${SESSION} under ${projectsDir}`,
    });
  });
});
