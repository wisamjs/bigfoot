import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { alsoRunningLines, duration, parseChecks, parseDirectories, timeLimitMs } from "./check-run.mjs";

const PS = `  PID STARTED                          COMMAND
  101 Mon Nov 30 20:26:01 2026     npm run a11y
  102 Mon Nov 30 20:26:02 2026     sh -c node scripts/a11y.mjs
  103 Mon Nov 30 20:26:02 2026     node scripts/a11y.mjs
  201 Mon Nov 30 21:02:10 2026     node scripts/smoke.mjs
  301 Mon Nov 30 21:05:00 2026     node scripts/capture.mjs /home --width 375
  401 Mon Nov 30 21:06:00 2026     node scripts/a11y-shard.mjs
  501 Mon Nov 30 21:07:00 2026     vim scripts/a11y.mjs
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

describe("timeLimitMs", () => {
  it("is 5 minutes unless CHECK_TIME_LIMIT_MS sets it", () => {
    expect(timeLimitMs({})).toBe(300_000);
    expect(timeLimitMs({ CHECK_TIME_LIMIT_MS: "300" })).toBe(300);
    expect(duration(300_000)).toBe("5 min");
    expect(duration(300)).toBe("0.3s");
  });
});

describe("startCheck", () => {
  // A run that never finishes, as a hung a11y run did on BIG-260, with a short limit.
  it("stops a run that goes on past its limit, naming where it was", () => {
    const script = `
      import { startCheck } from "./scripts/check-run.mjs";
      startCheck("a11y", () => '/home state "header-menu"');
      process.on("exit", () => console.log("cleaned up"));
      await new Promise(() => {});
    `;
    const run = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
      env: { ...process.env, CHECK_TIME_LIMIT_MS: "300" },
      encoding: "utf8",
      timeout: 10_000,
    });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('✗ npm run a11y stopped after 0.3s, on /home state "header-menu"');
    // Exit handlers run, as the one in scripts/servers.mjs that stops the servers a run started.
    expect(run.stdout).toContain("cleaned up");
  });
});
