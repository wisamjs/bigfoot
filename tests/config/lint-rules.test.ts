// The lint rules that are on, as a snapshot: a change to eslint.config.mjs or a plugin upgrade
// that turns rules on or off shows up in review, next to CODING_STANDARDS.md ("Lint rule groups").
// After a deliberate change, update it with `npx vitest run tests/config/lint-rules.test.ts -u`.
import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

const eslint = new ESLint();

/** Names of the rules that are on for `file`, sorted. */
async function rulesOn(file: string) {
  const { rules = {} } = (await eslint.calculateConfigForFile(file)) as { rules?: Record<string, unknown> };
  return Object.entries(rules)
    .filter(([, setting]) => {
      const level = Array.isArray(setting) ? setting[0] : setting;
      return level !== 0 && level !== "off";
    })
    .map(([name]) => name)
    .toSorted();
}

const FILES = ["src/components/ui/modal/modal.tsx", "src/components/ui/modal/modal.test.tsx"];

describe.each(FILES)("lint rules on for %s", (file) => {
  // The first lint starts the TypeScript project service, which takes over 10s on a cold CI
  // runner (as in boundaries.test.ts); after that each case takes about 100ms.
  beforeAll(async () => {
    await eslint.lintText("", { filePath: file });
  }, 60_000);

  it("match the snapshot", async () => {
    expect(await rulesOn(file)).toMatchSnapshot();
  });

  it.each([
    [
      "raw HTML",
      "@eslint-react/dom-no-dangerously-set-innerhtml",
      `export const A = ({ t }: { t: string }) => <div dangerouslySetInnerHTML={{ __html: t }} />;`,
    ],
    ["a script URL", "@eslint-react/dom-no-script-url", `export const A = () => <a href="javascript:void 0">x</a>;`],
    ["eval", "no-eval", `export const f = (t: string) => eval(t);`],
    ["new Function", "no-new-func", `export const f = (t: string) => new Function(t);`],
    ["a string timer", "@typescript-eslint/no-implied-eval", `export const f = (t: string) => setTimeout(t, 0);`],
  ])("refuse %s with %s, so typed text can't run as script (BIG-89)", async (_, rule, code) => {
    const [result] = await eslint.lintText(code, { filePath: file });
    expect(result.messages.filter((m) => m.severity === 2).map((m) => m.ruleId)).toContain(rule);
  });

  it("refuse a function with a cyclomatic complexity over 10 (BIG-116)", async () => {
    const branches = Array.from({ length: 10 }, (_, i) => `if (n === ${i}) return ${i};`).join(" ");
    const [result] = await eslint.lintText(`export function f(n: number) { ${branches} return -1; }`, { filePath: file });
    expect(result.messages.filter((m) => m.severity === 2).map((m) => m.ruleId)).toContain("complexity");
  });

  it.each([
    [
      "with no reason",
      "@eslint-community/eslint-comments/require-description",
      `// eslint-disable-next-line no-eval\nexport const f = (t: string) => eval(t);`,
    ],
    [
      "with no rule named",
      "@eslint-community/eslint-comments/no-unlimited-disable",
      `// eslint-disable-next-line -- because\nexport const f = (t: string) => eval(t);`,
    ],
    ["that silences nothing", null, `// eslint-disable-next-line no-eval -- because\nexport const f = 1;`],
  ])("refuse an inline disable %s (BIG-236)", async (_, rule, code) => {
    const [result] = await eslint.lintText(code, { filePath: file });
    expect(result.messages.filter((m) => m.severity === 2).map((m) => m.ruleId)).toContain(rule);
  });

  it.each([
    ["a ticket number", "comments/no-ticket", "// Read once (BIG-12).\nexport const a = 1;"],
    ["quoted copy", "comments/no-quoted-copy", '// Shows "Saved".\nexport const a = 1;'],
    ["over three lines", "comments/max-lines", "// One.\n// Two.\n// Three.\n// Four.\nexport const a = 1;"],
    ...["TODO", "FIXME", "XXX", "HACK"].map((term) => [`a ${term}`, "no-warning-comments", `// ${term}: later\nexport const a = 1;`]),
  ])("refuse a comment with %s (BIG-330)", async (_, rule, code) => {
    const [result] = await eslint.lintText(code, { filePath: file });
    expect(result.messages.filter((m) => m.severity === 2).map((m) => m.ruleId)).toContain(rule);
  });

  it("report each problem once: no react-hooks rule is on beside its ESLint React copy", async () => {
    const on = new Set(await rulesOn(file));
    const twice = [...on]
      .filter((name) => name.startsWith("react-hooks/"))
      .filter((name) => on.has(name.replace("react-hooks/", "@eslint-react/")));
    expect(twice).toEqual([]);
  });
});

describe("story files (BIG-261)", () => {
  const story = "src/components/ui/modal/modal.stories.tsx";

  beforeAll(async () => {
    await eslint.lintText("", { filePath: story });
  }, 60_000);

  /** The error messages ESLint gives `code` as a story file. */
  async function errors(code: string, filePath = story) {
    const [result] = await eslint.lintText(code, { filePath });
    return result.messages.filter((m) => m.severity === 2).map((m) => m.message);
  }

  it.each([
    ["new Date()", "export const at = new Date().toISOString();"],
    ["Date.now()", "export const at = Date.now();"],
  ])("refuse %s, naming NOW and on() as the fix", async (_, code) => {
    expect(await errors(code)).toEqual([expect.stringContaining("Date stories from NOW or on() in src/test/pages.ts")]);
  });

  it("allow a date built from a value, and the real clock outside stories", async () => {
    expect(await errors('export const at = new Date("2026-11-18T09:30:00Z");')).toEqual([]);
    expect(await errors("export const at = Date.now();", "src/components/ui/modal/modal.tsx")).toEqual([]);
  });

  it("still refuse a barrel file", async () => {
    expect(await errors('export * from "@/components/ui/modal/modal";')).toEqual([expect.stringContaining("No barrel files")]);
  });
});

describe("the design system's one index.ts (BIG-280)", () => {
  const index = "src/components/ui/index.ts";
  const component = "src/components/ui/modal/modal.tsx";
  const feature = "src/features/auth/auth-card/auth-card.tsx";

  beforeAll(async () => {
    await eslint.lintText("", { filePath: index });
  }, 60_000);

  async function errors(code: string, filePath = index) {
    const [result] = await eslint.lintText(code, { filePath });
    return result.messages.filter((m) => m.severity === 2).map((m) => m.message);
  }

  it("allow named re-exports", async () => {
    expect(await errors('export { Modal } from "@/components/ui/modal/modal";\n')).toEqual([]);
  });

  it.each([
    ["an export *", 'export * from "@/components/ui/modal/modal";\n', "No barrel files"],
    [
      "anything besides re-exports",
      'export { Modal } from "@/components/ui/modal/modal";\nexport const x = 1;\n',
      "An index.ts holds only",
    ],
  ])("refuse %s", async (_, code, message) => {
    expect(await errors(code)).toContainEqual(expect.stringContaining(message));
  });

  it("let code outside import the barrel, and nothing deeper", async () => {
    expect(await errors('import { Button } from "@/components/ui";\nexport { Button };\n', feature)).toEqual([]);
    expect(await errors('import { Button } from "@/components/ui/button/button";\nexport { Button };\n', feature)).toEqual([
      expect.stringContaining('Import the design system from "@/components/ui"'),
    ]);
  });

  it.each([
    ["the barrel", "@/components/ui", "import the file itself"],
    ["another component by relative path", "../button/button", "not relative path"],
    ["a file beside it by relative path", "./modal", "not relative path"],
  ])("stop a component importing %s", async (_, source, message) => {
    const found = await errors(`import { Button } from "${source}";\nexport { Button };\n`, component);
    expect(found).toContainEqual(expect.stringContaining(message));
  });

  it("let a component import another's file by alias", async () => {
    expect(await errors('import { Button } from "@/components/ui/button/button";\nexport { Button };\n', component)).toEqual([]);
  });
});

describe("the shared components' one index.ts (BIG-282)", () => {
  const index = "src/components/shared/index.ts";
  const component = "src/components/shared/application-progress/application-progress.tsx";
  const feature = "src/features/journey/link-gone/link-gone.tsx";
  const route = "src/app/page.tsx";

  beforeAll(async () => {
    await eslint.lintText("", { filePath: index });
  }, 60_000);

  async function errors(code: string, filePath = index) {
    const [result] = await eslint.lintText(code, { filePath });
    return result.messages.filter((m) => m.severity === 2).map((m) => m.message);
  }
  const importing = (source: string) => `import { DateTile } from "${source}";\nexport { DateTile };\n`;

  it("allow named re-exports, and refuse anything else", async () => {
    expect(await errors('export { DateTile } from "@/components/shared/date-tile/date-tile";\n')).toEqual([]);
    expect(await errors('export * from "@/components/shared/date-tile/date-tile";\n')).toContainEqual(
      expect.stringContaining("No barrel files"),
    );
    expect(await errors("export const x = 1;\n")).toContainEqual(expect.stringContaining("An index.ts holds only"));
  });

  it.each([feature, route])("let %s import the index.ts, and nothing deeper", async (from) => {
    expect(await errors(importing("@/components/shared"), from)).toEqual([]);
    expect(await errors(importing("@/components/shared/date-tile/date-tile"), from)).toContainEqual(
      expect.stringContaining('Import shared components from "@/components/shared"'),
    );
  });

  it.each([
    ["the index.ts", "@/components/shared", "import the file itself"],
    ["another component by relative path", "../date-tile/date-tile", "not relative path"],
    ["the design system past its index.ts", "@/components/ui/badge/badge", 'Import the design system from "@/components/ui"'],
  ])("stop a shared component importing %s", async (_, source, message) => {
    expect(await errors(importing(source), component)).toContainEqual(expect.stringContaining(message));
  });

  it("let a shared component import another's file by alias", async () => {
    expect(await errors(importing("@/components/shared/date-tile/date-tile"), component)).toEqual([]);
  });
});

describe("each feature's one index.ts (BIG-281)", () => {
  const index = "src/features/shell/index.ts";
  const inShell = "src/features/shell/app-header/app-header.tsx";
  const inApplications = "src/features/applications/interview-row/interview-row.tsx";
  const route = "src/app/page.tsx";

  beforeAll(async () => {
    await eslint.lintText("", { filePath: index });
  }, 60_000);

  async function errors(code: string, filePath: string) {
    const [result] = await eslint.lintText(code, { filePath });
    return result.messages.filter((m) => m.severity === 2).map((m) => m.message);
  }
  const importing = (source: string) => `import { Wordmark } from "${source}";\nexport { Wordmark };\n`;

  it("allow named re-exports, and refuse anything else", async () => {
    expect(await errors('export { Wordmark } from "@/features/shell/wordmark/wordmark";\n', index)).toEqual([]);
    expect(await errors('export * from "@/features/shell/wordmark/wordmark";\n', index)).toContainEqual(
      expect.stringContaining("No barrel files"),
    );
    expect(await errors("export const x = 1;\n", index)).toContainEqual(expect.stringContaining("An index.ts holds only"));
  });

  it.each([route, inApplications])("let %s import a feature's index.ts, and nothing deeper", async (from) => {
    expect(await errors(importing("@/features/shell"), from)).toEqual([]);
    expect(await errors(importing("@/features/shell/wordmark/wordmark"), from)).toContainEqual(
      expect.stringContaining('Import another feature from its index.ts: "@/features/<feature>"'),
    );
  });

  it.each([
    ["its own index.ts", "@/features/shell", "import the file itself"],
    ["a file by relative path", "../wordmark/wordmark", "not relative path"],
  ])("stop a feature's file importing %s", async (_, source, message) => {
    expect(await errors(importing(source), inShell)).toContainEqual(expect.stringContaining(message));
  });

  it("let a feature's file import another of its files by alias, and still hold it to the design system's index.ts", async () => {
    expect(await errors(importing("@/features/shell/wordmark/wordmark"), inShell)).toEqual([]);
    expect(await errors('import { Button } from "@/components/ui/button/button";\nexport { Button };\n', inShell)).toContainEqual(
      expect.stringContaining('Import the design system from "@/components/ui"'),
    );
  });
});

describe("alias imports outside the components and features (BIG-335)", () => {
  const files = ["src/lib/calendar.test.ts", "src/app/page.tsx", "src/test/pages.ts", "src/proxy.ts"];

  beforeAll(async () => {
    await eslint.lintText("", { filePath: files[0] });
  }, 60_000);

  async function errors(source: string, filePath: string) {
    const [result] = await eslint.lintText(`import { x } from "${source}";\nexport { x };\n`, { filePath });
    return result.messages.filter((m) => m.ruleId === "no-restricted-imports").map((m) => m.message);
  }

  it.each(files)("stop %s importing by relative path, and let it import by alias", async (filePath) => {
    for (const source of ["./calendar", "../lib/calendar"]) {
      expect(await errors(source, filePath)).toEqual([expect.stringContaining("not relative path")]);
    }
    expect(await errors("@/lib/calendar", filePath)).toEqual([]);
  });

  it("still hold a route to the design system's index.ts", async () => {
    expect(await errors("@/components/ui/button/button", files[1])).toEqual([
      expect.stringContaining('Import the design system from "@/components/ui"'),
    ]);
  });
});

describe("the design system's components, never their raw elements (BIG-82)", () => {
  const feature = "src/features/auth/auth-card/auth-card.tsx";
  const story = "src/features/journey/link-gone/link-gone.stories.tsx";
  const test = "src/features/auth/auth-card/auth-card.test.tsx";
  const route = "src/app/page.tsx";
  const shared = "src/components/shared/date-tile/date-tile.tsx";
  const designSystem = "src/components/ui/modal/modal.tsx";

  beforeAll(async () => {
    await eslint.lintText("", { filePath: feature });
  }, 60_000);

  async function errors(code: string, filePath = feature) {
    const [result] = await eslint.lintText(code, { filePath });
    return result.messages.filter((m) => m.ruleId === "no-restricted-syntax").map((m) => m.message);
  }
  const rendering = (jsx: string) => `export function P() {\n  return ${jsx};\n}\n`;

  it.each([
    ["<button>", '<button type="button">Go</button>', "Button"],
    ["<input>", '<input aria-label="Name" />', "Input"],
    ["<select>", '<select aria-label="Pick" />', "Select"],
    ["<textarea>", '<textarea aria-label="Notes" />', "Textarea"],
    ["<dialog>", "<dialog open>Hi</dialog>", "Modal"],
    ["<table>", "<table><tbody><tr><td>a</td></tr></tbody></table>", "Table"],
    ["the card class", '<div className="card p-6">a</div>', "Card"],
    ["the card class in a template", "<div className={`flex card ${'p-6'}`}>a</div>", "Card"],
  ])("refuse %s outside the design system, naming its component", async (_, jsx, component) => {
    for (const filePath of [feature, story, route, shared]) {
      expect(await errors(rendering(jsx), filePath)).toEqual([expect.stringContaining(component)]);
    }
  });

  it("allow a hidden field, a class that only contains the word card, and the design system's own elements", async () => {
    expect(await errors(rendering('<input type="hidden" name="next" value="/home" />'))).toEqual([]);
    expect(await errors(rendering('<div className="bg-card-strong rounded-card">a</div>'))).toEqual([]);
    expect(await errors(rendering('<button type="button">Go</button>'), designSystem)).toEqual([]);
  });

  it("let a test render a bare element, to probe a helper", async () => {
    expect(await errors(rendering('<button type="button">Go</button>'), test)).toEqual([]);
  });

  it("still refuse a barrel file, and the real clock in a story", async () => {
    expect(await errors('export * from "@/features/auth/auth-card/auth-card";\n')).toEqual([expect.stringContaining("No barrel files")]);
    expect(await errors("export const at = Date.now();\n", story)).toEqual([expect.stringContaining("reads the real clock")]);
  });
});

describe("no process in a unit or component test", () => {
  async function errors(source: string, filePath: string) {
    const [result] = await eslint.lintText(`import { execFileSync } from "${source}";\nexport { execFileSync };\n`, { filePath });
    return result.messages.filter((m) => m.ruleId === "@typescript-eslint/no-restricted-imports").map((m) => m.message);
  }

  it.each([
    ["src/lib/api.test.ts", "node:child_process"],
    ["src/components/ui/modal/modal.test.tsx", "child_process"],
    ["scripts/pre-commit.test.ts", "node:child_process"],
    ["eslint-rules/comments.test.ts", "node:child_process"],
    ["e2e/browser.test.mts", "child_process"],
  ])("refuse %s importing %s, pointing to the repo project", async (filePath, source) => {
    expect(await errors(source, filePath)).toEqual([expect.stringContaining("the repo project")]);
  });

  it.each(["tests/config/vercel-ignore.test.ts", "scripts/commit-lock.test.ts", "e2e/signals.test.mts", "scripts/pre-commit.mjs"])(
    "let %s, in the repo project or a script, start one",
    async (filePath) => {
      expect(await errors("node:child_process", filePath)).toEqual([]);
    },
  );
});
