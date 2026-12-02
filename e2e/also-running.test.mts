import { describe, expect, it } from "vitest";
import { alsoRunningLines, parseChecks, parseDirectories } from "./also-running.mts";

const PS = `  PID STARTED                          COMMAND
  101 Mon Nov 30 20:26:01 2026     npm run a11y
  102 Mon Nov 30 20:26:02 2026     sh -c playwright test --project=a11y
  103 Mon Nov 30 20:26:02 2026     node /repo/.claude/worktrees/big-305/node_modules/.bin/playwright test --project=a11y
  201 Mon Nov 30 21:02:10 2026     node /repo/node_modules/.bin/playwright test --project=smoke
  301 Mon Nov 30 21:05:00 2026     node /repo/node_modules/.bin/playwright test --project=capture
  401 Mon Nov 30 21:06:00 2026     node /repo/node_modules/.bin/playwright test --project=snapshots
  501 Mon Nov 30 21:07:00 2026     vim e2e/a11y.spec.mts
`;

describe("parseChecks", () => {
  it("finds smoke, a11y, and capture runs, and nothing else", () => {
    expect(parseChecks(PS).map(({ pid, name }) => [pid, name])).toEqual([
      ["102", "a11y"],
      ["103", "a11y"],
      ["201", "smoke"],
      ["301", "capture"],
    ]);
  });

  it("reads when each started", () => {
    expect(parseChecks(PS)[0].started).toEqual(new Date("Mon Nov 30 20:26:02 2026"));
  });
});

describe("parseDirectories", () => {
  it("maps each pid to its working directory", () => {
    expect(parseDirectories("p102\nfcwd\nn/repo/.claude/worktrees/big-305\np201\nfcwd\nn/repo\n")).toEqual(
      new Map([
        ["102", "/repo/.claude/worktrees/big-305"],
        ["201", "/repo"],
      ]),
    );
  });
});

describe("alsoRunningLines", () => {
  const directories = new Map([
    ["102", "/repo/.claude/worktrees/big-305"],
    ["103", "/repo/.claude/worktrees/big-305"],
    ["201", "/repo"],
    ["301", "/repo/.claude/worktrees/big-322"],
  ]);

  it("names each other checkout's check once, with its folder and start", () => {
    expect(alsoRunningLines(parseChecks(PS), directories, { self: "/repo/.claude/worktrees/big-322", mainCheckout: "/repo" })).toEqual([
      "Also running: a11y in .claude/worktrees/big-305 (since 20:26)",
      "Also running: smoke in the main checkout (since 21:02)",
    ]);
  });

  it("names a checkout outside the main one by its full path", () => {
    expect(alsoRunningLines(parseChecks(PS), directories, { self: "/repo", mainCheckout: "/elsewhere" })).toContain(
      "Also running: a11y in /repo/.claude/worktrees/big-305 (since 20:26)",
    );
  });

  it("prints nothing when only this checkout runs checks", () => {
    expect(alsoRunningLines(parseChecks(PS), new Map([["201", "/repo"]]), { self: "/repo", mainCheckout: "/repo" })).toEqual([]);
  });
});
