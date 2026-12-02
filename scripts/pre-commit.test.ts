import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CHECKS,
  checkRuns,
  errorsOf,
  eslintErrors,
  failureBlock,
  located,
  openapiErrors,
  prettierErrors,
  pytestErrors,
  runChecks,
  spelled,
  summaryLines,
  tscErrors,
  vitestErrors,
} from "./pre-commit.mjs";
import { ROOT } from "./snapshot-store.mjs";

const lineOf = (file: string, needle: string) =>
  readFileSync(join(ROOT, file), "utf8")
    .split("\n")
    .findIndex((line) => line.includes(needle)) + 1;

describe("which files a check looks at", () => {
  const config = JSON.parse(readFileSync(join(ROOT, "cspell.json"), "utf8"));
  const pick = (name: string, staged: string[]) => CHECKS.find((check) => check.name === name)?.files?.(staged);

  it("spells the staged files cspell.json takes in, less its ignored paths", () => {
    expect(spelled("README.md", config)).toBe(true);
    expect(spelled("src/lib/dates.ts", config)).toBe(true);
    expect(spelled(".claude/skills/pick-up-ticket/SKILL.md", config)).toBe(true);
    expect(spelled(".claude/worktrees/big-1/README.md", config)).toBe(false);
    expect(spelled(".claude/skills/typeui-design-system/buttons.md", config)).toBe(false);
    expect(spelled("docs/snapshots/home/empty-dark.png", config)).toBe(false);
  });

  it("formats and lints the staged frontend files, and Ruff checks the staged Python in api/ and scripts/", () => {
    const staged = ["src/a.tsx", "src/app/globals.css", "scripts/x.mjs", "api/app/main.py", "scripts/openapi.py", "README.md", "x.png"];
    expect(pick("format", staged)).toEqual(["src/a.tsx", "src/app/globals.css", "scripts/x.mjs"]);
    expect(pick("eslint", staged)).toEqual(["src/a.tsx", "scripts/x.mjs"]);
    expect(pick("ruff", staged)).toEqual(["api/app/main.py", "scripts/openapi.py"]);
  });

  it("passes every staged file to the comment check, which picks those ESLint doesn't lint", () => {
    expect(pick("comments", ["src/app/globals.css", "README.md"])).toEqual(["src/app/globals.css", "README.md"]);
  });

  it("runs types, tests, and stories on the whole project, whatever is staged", () => {
    for (const name of ["node-modules", "tokens", "stories", "pytest", "openapi", "tsc", "test", "extension", "test-storybook"])
      expect(pick(name, ["README.md"])).toBeUndefined();
  });
});

describe("which checks a commit runs", () => {
  const run = (touched: { app: boolean; extension: boolean }) =>
    CHECKS.filter((check) => checkRuns(check, touched)).map((check) => check.name);

  it("runs only spelling and the tracked node_modules check for docs", () => {
    expect(run({ app: false, extension: false })).toEqual(["spell", "node-modules"]);
  });

  it("runs spelling, formatting, tokens, lint, and the extension's tests for the extension alone, never the app's other checks", () => {
    expect(run({ app: false, extension: true })).toEqual(["spell", "node-modules", "format", "tokens", "comments", "eslint", "extension"]);
  });

  it("runs the app's checks for the app, and the extension's tests only when it is touched too", () => {
    expect(run({ app: true, extension: false })).not.toContain("extension");
    expect(run({ app: true, extension: true })).toEqual(CHECKS.map((check) => check.name));
  });
});

describe("one line per error", () => {
  it("reads cspell, the token and stories checks, and Ruff, from api/", () => {
    expect(located({ output: "src/a.ts:1:34 - Unknown word (behaviorr)\n" })).toEqual(["src/a.ts:1: Unknown word (behaviorr)"]);
    expect(located({ output: 'src/b.tsx:12  "p-[13px]"  use the spacing scale\n\n1 design-token problem(s). Spec: …\n' })).toEqual([
      'src/b.tsx:12: "p-[13px]"  use the spacing scale',
    ]);
    expect(located({ output: "src/c/c.tsx: add c.stories.tsx beside it\n\n1 component without stories.\n" })).toEqual([
      "src/c/c.tsx:1: add c.stories.tsx beside it",
    ]);
    const ruff =
      "app/x.py:1:8: F401 [*] `os` imported but unused\n../scripts/y.py:2:1: unformatted: File would be reformatted\nFound 1 error.\n";
    expect(located({ output: ruff, base: "api" })).toEqual([
      "api/app/x.py:1: F401 [*] `os` imported but unused",
      "scripts/y.py:2: unformatted: File would be reformatted",
    ]);
  });

  it("reads Prettier's list, and says when a partly staged file was left unfixed", () => {
    const output = "src/a.ts\nsrc/b.ts\n[error] src/c.ts: SyntaxError: ';' expected. (2:15)\n[error]   1 | const x\n";
    expect(prettierErrors({ output, partial: new Set(["src/b.ts"]) })).toEqual([
      "src/a.ts:1: not formatted: run npm run format",
      "src/b.ts:1: not formatted: run npm run format; it has unstaged changes, so the hook left it to you",
      "src/c.ts:2: SyntaxError: ';' expected.",
    ]);
  });

  it("rewrites tsc's file(line,col) and drops its follow-on lines", () => {
    const output = "src/a.tsx(6,50): error TS2304: Cannot find name 'X'.\n  Did you mean 'Y'?\n";
    expect(tscErrors({ output })).toEqual(["src/a.tsx:6: TS2304: Cannot find name 'X'."]);
  });

  it("reads ESLint's JSON report, warnings too, with each rule", () => {
    const report = JSON.stringify([
      {
        filePath: join(ROOT, "src/a.ts"),
        messages: [
          { line: 2, ruleId: "no-unused-vars", severity: 2, message: "'x' is unused." },
          { line: 5, ruleId: null, severity: 1, message: "Unused eslint-disable\ndirective." },
        ],
      },
    ]);
    expect(eslintErrors({ report })).toEqual([
      "src/a.ts:2: 'x' is unused. (no-unused-vars)",
      "src/a.ts:5: Unused eslint-disable directive.",
    ]);
    expect(eslintErrors({ report: null })).toEqual([]);
  });

  it("points a failing Vitest test at its line in its test file, and a missed coverage floor at the config", () => {
    const file = join(ROOT, "src/a.test.ts");
    const report = JSON.stringify({
      testResults: [
        {
          name: file,
          status: "failed",
          message: "",
          assertionResults: [
            { status: "passed", fullName: "works", failureMessages: [] },
            {
              status: "failed",
              fullName: "dates adds a day",
              failureMessages: [`AssertionError: expected 2 to be 3\n    at ${file}:14:17\n    at runner.js:1:1`],
            },
          ],
        },
        { name: join(ROOT, "src/b.test.ts"), status: "failed", message: "Error: Cannot find module './c'\n  at …", assertionResults: [] },
      ],
    });
    const output = "ERROR: Coverage for lines (84.2%) does not meet global threshold (85%)\n";
    expect(vitestErrors({ output, report })).toEqual([
      "src/a.test.ts:14: dates adds a day — AssertionError: expected 2 to be 3",
      "src/b.test.ts:1: Error: Cannot find module './c'",
      `vitest.config.mts:${lineOf("vitest.config.mts", "thresholds:")}: Coverage for lines (84.2%) does not meet global threshold (85%)`,
    ]);
  });

  it("points a failing pytest test at its line, from 1, and a missed coverage floor at package.json", () => {
    const report = `<testsuite>
      <testcase classname="tests.test_a" name="test_ok" file="tests/test_a.py" line="3" time="0.1" />
      <testcase classname="tests.test_a" name="test_adds" file="tests/test_a.py" line="9" time="0.1"><failure message="assert 2 == 3&#10;+ where">trace</failure></testcase>
      <testcase classname="tests.test_b" name="test_quote" file="tests/test_b.py" line="0"><error message="KeyError: &quot;x&quot;">trace</error></testcase>
    </testsuite>`;
    const output = "FAIL Required test coverage of 98% not reached. Total coverage: 97.12%\n";
    expect(pytestErrors({ output, report })).toEqual([
      "api/tests/test_a.py:10: test_adds — assert 2 == 3",
      'api/tests/test_b.py:1: test_quote — KeyError: "x"',
      `package.json:${lineOf("package.json", '"test:api:unit"')}: Required test coverage of 98% not reached. Total coverage: 97.12%`,
    ]);
  });

  it("gives the OpenAPI check's advice, not its diff", () => {
    const output =
      '--- api/openapi.json\n+++ code\n@@ -1 +1 @@\n-  "a": 1\n+  "a": 2\n\napi/openapi.json is up to date on disk but not staged. Run `git add api/openapi.json`.\n';
    expect(openapiErrors({ output })).toEqual([
      "api/openapi.json:1: api/openapi.json is up to date on disk but not staged. Run `git add api/openapi.json`.",
    ]);
  });
});

describe("errorsOf", () => {
  it("reports nothing for a passing run", () => {
    expect(errorsOf({ code: 0, output: "src/a.ts:1: looks like an error" }, ["src/a.ts:1: x"])).toEqual([]);
  });

  it("falls back to a failing run's last two lines when the parser finds no error", () => {
    expect(errorsOf({ code: 1, output: "one\ntwo\nthree\n" }, [])).toEqual(["two", "three"]);
    expect(errorsOf({ code: 2, output: "" }, [])).toEqual(["exited with code 2, printing nothing"]);
  });
});

describe("failureBlock", () => {
  it("names the check, counts its errors and files, shows the first two, and points at the log", () => {
    const errors = ["src/a.ts:2: 'x' is unused.", "src/a.ts:5: no any.", "src/b.ts:1: no any."];
    expect(failureBlock({ name: "eslint", errors, log: ".precommit-logs/eslint.log" })).toBe(
      "eslint: 3 errors in 2 files — full log: .precommit-logs/eslint.log\n  src/a.ts:2: 'x' is unused.\n  src/a.ts:5: no any.",
    );
  });

  it("counts one error in the singular, leaves out files it can't name, and cuts a long line short", () => {
    const long = `src/a.ts:1: ${"x".repeat(400)}`;
    const block = failureBlock({ name: "test", errors: [long], log: ".precommit-logs/test.log" });
    expect(block.split("\n")[0]).toBe("test: 1 error in 1 file — full log: .precommit-logs/test.log");
    expect(block.split("\n")[1]).toHaveLength(2 + 300);
    expect(failureBlock({ name: "tsc", errors: ["next typegen failed"], log: "l" })).toBe(
      "tsc: 1 error — full log: l\n  next typegen failed",
    );
  });
});

describe("runChecks", () => {
  const checks = [
    { name: "spell" },
    { name: "test", heavy: true },
    { name: "tsc" },
    { name: "test-storybook", heavy: true },
    { name: "eslint" },
  ];

  /** Runs the checks with a fake `run` that records which checks ran at the same time. */
  async function overlaps(locked?: (work: () => Promise<{ name: string }[]>) => Promise<{ name: string }[]>) {
    const running = new Set<string>();
    const together: string[][] = [];
    const run = async ({ name }: { name: string }) => {
      running.add(name);
      together.push([...running].toSorted());
      await new Promise((resolve) => setTimeout(resolve, 5));
      running.delete(name);
      return { name };
    };
    return { results: await runChecks(checks, { jobs: 4, run, locked }), together };
  }

  it("never runs the unit tests and the story tests at once, while the cheaper checks run beside them", async () => {
    const { results, together } = await overlaps();
    expect(results.map((result) => result.name)).toEqual(["spell", "test", "tsc", "test-storybook", "eslint"]);
    expect(together.some((names) => names.includes("test") && names.includes("test-storybook"))).toBe(false);
    expect(together.some((names) => names.includes("test") && names.length > 1)).toBe(true);
    expect(Math.max(...together.map((names) => names.length))).toBeLessThanOrEqual(4);
  });

  it("runs only the heavy checks inside the lock", async () => {
    const inside: string[] = [];
    await overlaps(async (work) => {
      const results = await work();
      inside.push(...results.map((result) => result.name));
      return results;
    });
    expect(inside).toEqual(["test", "test-storybook"]);
  });

  it("marks exactly the unit tests and the story tests as heavy", () => {
    expect(CHECKS.filter((check) => "heavy" in check && check.heavy).map((check) => check.name)).toEqual(["test", "test-storybook"]);
  });
});

describe("summaryLines", () => {
  it("gives each check's time and peak memory, then the commit's", () => {
    const lines = summaryLines(
      [
        { name: "tsc", ms: 2100, kb: 790 * 1024 },
        { name: "test-storybook", ms: 33_500, kb: 6.4 * 1024 * 1024 },
        { name: "stories", ms: 100, kb: 0 },
      ],
      { ms: 58_500, kb: 6.7 * 1024 * 1024 },
    );
    expect(lines).toEqual([
      "tsc                2.1s  peak  790 MB",
      "test-storybook    33.5s  peak  6.4 GB",
      "stories            0.1s  peak not sampled (under 0.5s)",
      "total             58.5s  peak  6.7 GB",
    ]);
  });
});
