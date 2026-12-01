import { describe, expect, it } from "vitest";
import { asRunLog, cutDomDumps, digest, failedTests, report } from "./ci-failures.mjs";

const line = (job: string, step: string, text: string) => `${job}\t${step}\t2026-11-23T01:28:24.5Z ${text}`;

describe("digest", () => {
  it("drops timestamps, colour codes and the job and step prefixes", () => {
    const log = line("storybook", "Run tests", "^[[31m×^[[39m Save Detail");
    expect(digest(log)).toBe("== storybook\n× Save Detail");
  });

  it("drops real escape codes and a byte-order mark too", () => {
    const log = `storybook\tRun\t﻿2026-11-23T01:28:24Z \x1b[1mFAIL\x1b[22m x`;
    expect(digest(log)).toBe("== storybook\n✗ x\n--\nFAIL x");
  });

  it("groups lines by job, in the order the jobs first appear", () => {
    const log = [line("a", "s", "one"), line("b", "s", "two"), line("a", "s", "three")].join("\n");
    expect(digest(log)).toBe("== a\none\nthree\n\n== b\ntwo");
  });

  it("keeps only the last lines of a long job log", () => {
    const log = [1, 2, 3, 4, 5].map((n) => line("a", "s", `line ${n}`)).join("\n");
    expect(digest(log, 2)).toBe("== a\nline 4\nline 5");
  });

  it("keeps error lines from above the tail, with a gap marked", () => {
    const log = [line("a", "s", "Error: boom"), ...[1, 2, 3].map((n) => line("a", "s", `step ${n}`))].join("\n");
    expect(digest(log, 2)).toBe("== a\nError: boom\n…\nstep 2\nstep 3");
  });

  it("names each failed test and its error first, then the log with its DOM dump cut (BIG-261)", () => {
    const failure = [
      " FAIL  |storybook (chromium)| src/a.stories.tsx > Phone",
      "TestingLibraryElementError: ",
      "Unable to find an element with the text: /^In \\d+ days$/. This could be because…",
      "",
      "Ignored nodes: comments, script, style",
      ...Array.from({ length: 30 }, (_, n) => `  <div id="${n}">`),
      "    Where things stand",
      "  </div>",
      " ❯ src/a.stories.tsx:12:5",
    ];
    const log = failure.map((text) => line("storybook", "Run tests", text)).join("\n");
    expect(digest(log, 100).split("\n")).toEqual([
      "== storybook",
      "✗ |storybook (chromium)| src/a.stories.tsx > Phone",
      "    Unable to find an element with the text: /^In \\d+ days$/. This could be because…",
      "--",
      ...failure
        .slice(0, 5)
        .filter(Boolean)
        .map((text) => text.trimEnd()),
      '  <div id="0">',
      '  <div id="1">',
      '  <div id="2">',
      '  <div id="3">',
      "  … 28 more line(s) of DOM",
      " ❯ src/a.stories.tsx:12:5",
    ]);
  });

  it("skips blank lines and lines without a job and step", () => {
    expect(digest(["", "stray", line("a", "s", "   "), line("a", "s", "kept")].join("\n"))).toBe("== a\nkept");
  });
});

describe("failedTests", () => {
  it("lists a test failed twice once, with an assertion's expected line or an error's message", () => {
    const lines = [
      " FAIL  a.test.ts > adds",
      "AssertionError: expected 2 to be 3",
      " FAIL  b.test.ts > reads",
      "TypeError: x is undefined",
      " FAIL  a.test.ts > adds",
      "AssertionError: expected 2 to be 3",
    ];
    expect(failedTests(lines)).toEqual([
      "✗ a.test.ts > adds\n    AssertionError: expected 2 to be 3",
      "✗ b.test.ts > reads\n    TypeError: x is undefined",
    ]);
  });

  it("names a test even when no line says why", () => {
    expect(failedTests([" FAIL  a.test.ts > adds", "Timed out"])).toEqual(["✗ a.test.ts > adds"]);
  });
});

describe("cutDomDumps", () => {
  it("leaves a short dump and other lines alone", () => {
    expect(cutDomDumps(["x", "<div>", "</div>", "y"], 4)).toEqual(["x", "<div>", "</div>", "y"]);
  });
});

describe("report (BIG-323)", () => {
  const run = (databaseId: number, status: string, conclusion = "") => ({
    databaseId,
    workflowName: "CI",
    status,
    conclusion,
    headSha: "abc",
  });
  const job = (databaseId: number, name: string, status: string, conclusion = "") => ({ databaseId, name, status, conclusion });
  const never = () => {
    throw new Error("not read");
  };

  it("reads a failed job of a run still going from its own log, and names the jobs still running", () => {
    const jobs = () => [
      job(1, "fast-checks", "completed", "failure"),
      job(2, "unit-tests", "completed", "success"),
      job(3, "storybook (1/2)", "in_progress"),
      job(4, "runtime", "queued"),
    ];
    const jobLog = (id: number) =>
      id === 1 ? "\ufeff2026-12-01T02:10:57.1Z Run npm run spell\n2026-12-01T02:10:58.2Z Error: unknown word" : never();
    expect(report("b", [run(9, "in_progress")], { failedLog: never, jobs, jobLog })).toEqual([
      "# CI (run 9, still running)\n== fast-checks\nRun npm run spell\nError: unknown word\n",
      "still running: storybook (1/2), runtime",
    ]);
  });

  it("says nothing has failed yet while jobs run", () => {
    const jobs = () => [job(1, "fast-checks", "completed", "success"), job(2, "runtime", "in_progress")];
    expect(report("b", [run(9, "in_progress")], { failedLog: never, jobs, jobLog: never })).toEqual([
      "nothing has failed yet in the latest runs of b",
      "still running: runtime",
    ]);
  });

  it("reads a finished run's failed jobs with --log-failed, and skips older commits' runs", () => {
    const runs = [run(9, "completed", "failure"), run(8, "completed", "success"), { ...run(7, "completed", "failure"), headSha: "old" }];
    const failedLog = (id: number) => (id === 9 ? line("unit-tests", "Run", "FAIL a.test.ts") : never());
    expect(report("b", runs, { failedLog, jobs: never, jobLog: never })).toEqual([
      "# CI (run 9)\n== unit-tests\n✗ a.test.ts\n--\nFAIL a.test.ts\n",
    ]);
  });

  it("says when nothing failed, and when there are no runs", () => {
    expect(report("b", [run(9, "completed", "success")], { failedLog: never, jobs: never, jobLog: never })).toEqual([
      "✓ nothing failed in the latest runs of b",
    ]);
    expect(report("b", [], { failedLog: never, jobs: never, jobLog: never })).toEqual(["no runs for b yet"]);
  });
});

describe("asRunLog", () => {
  it("puts the job on each line of a raw log, so digest groups it", () => {
    expect(asRunLog("a", "one\ntwo")).toBe("a\tlog\tone\na\tlog\ttwo");
  });
});
