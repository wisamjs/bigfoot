import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { componentProblems, extensionProblems, paletteProblems } from "./check-tokens.mjs";

/** A globals.css with the given base, role and theme declarations, in the real file's tiers. */
function css({ base = "", roles = "", theme = "", shadcn = "", rest = "" }) {
  return `/* @tokens base */\n:root {\n${base}\n}\n/* @tokens roles */\n:root {\n${roles}\n}\n/* @tokens shadcn */\n:root {\n${shadcn}\n}\n/* @tokens theme */\n@theme inline {\n${theme}\n}\n${rest}`;
}

const BASE = "--pink-800: #4f1135;\n--mauve-50: #faebf1;";
const ROLES = "--brand: var(--pink-800);\n--surface: var(--mauve-50);";
const THEME = "--color-brand: var(--brand);\n--color-surface: var(--surface);";

describe("paletteProblems", () => {
  it("passes roles that point at base steps and are used as utilities", () => {
    expect(
      paletteProblems({
        css: css({ base: BASE, roles: ROLES, theme: THEME }),
        sources: ['<div className="bg-surface hover:text-brand/80" />'],
      }),
    ).toEqual([]);
  });

  it("fails a raw colour outside the base block, in a role or in component CSS", () => {
    const problems = paletteProblems({
      css: css({
        base: BASE,
        roles: `${ROLES}\n--card: #f5d6e3;`,
        theme: THEME,
        rest: ".x { color: rgba(0, 0, 0, 0.5); background: var(--card); }",
      }),
      sources: ["bg-surface text-brand"],
    });
    expect(problems).toEqual([
      expect.stringContaining('"#f5d6e3" outside the base block'),
      expect.stringContaining('"rgba(" outside the base block'),
    ]);
  });

  it("fails two base steps with one value, ignoring case", () => {
    const problems = paletteProblems({
      css: css({
        base: `${BASE}\n--pink-50: #FAEBF1;`,
        roles: `${ROLES}\n--soft: var(--pink-50);`,
        theme: THEME,
        rest: ".y { color: var(--soft); }",
      }),
      sources: ["bg-surface text-brand"],
    });
    expect(problems).toEqual([expect.stringContaining("--pink-50 repeats --mauve-50")]);
  });

  it("fails a token nothing uses, counting the @theme mapping as no use", () => {
    expect(paletteProblems({ css: css({ base: BASE, roles: ROLES, theme: THEME }), sources: ["bg-surface"] })).toEqual([
      expect.stringContaining("--brand is unused"),
    ]);
  });

  it("fails a base step that no role points at", () => {
    expect(
      paletteProblems({
        css: css({ base: `${BASE}\n--red-50: #fdecec;`, roles: ROLES, theme: THEME }),
        sources: ["bg-surface text-brand"],
      }),
    ).toEqual([expect.stringContaining("--red-50 is unused")]);
  });

  it("counts shadow utilities by their own name, and leaves shadcn's variables alone", () => {
    const problems = paletteProblems({
      css: css({
        base: BASE,
        roles: `${ROLES}\n--shadow-xs: 0 1px color-mix(in srgb, var(--pink-800) 10%, transparent);`,
        theme: `${THEME}\n--shadow-xs: var(--shadow-xs);`,
        shadcn: "--destructive: var(--brand);",
      }),
      sources: ["bg-surface text-brand shadow-xs"],
    });
    expect(problems).toEqual([]);
  });

  it("passes the real globals.css", () => {
    expect(execFileSync("node", ["scripts/check-tokens.mjs"], { encoding: "utf8" })).toContain("Design tokens: OK");
  });
});

describe("componentProblems", () => {
  const real = readFileSync("src/app/globals.css", "utf8");

  it("fails raw colours, ad-hoc radii and shadows Bigfoot doesn't define", () => {
    const problems = componentProblems(real, [{ path: "a.tsx", text: 'const a = "#fff";\n<div className="rounded-[3px] shadow-sm" />' }]);
    expect(problems).toEqual([
      expect.stringContaining('a.tsx:1  "#fff"'),
      expect.stringContaining('a.tsx:2  "rounded-["'),
      expect.stringContaining('a.tsx:2  "shadow-sm"'),
    ]);
  });

  it("passes token utilities", () => {
    expect(componentProblems(real, [{ path: "b.tsx", text: '<div className="bg-card rounded-card shadow-md" />' }])).toEqual([]);
  });
});

describe("componentProblems: named type styles and widths (BIG-261)", () => {
  const real = readFileSync("src/app/globals.css", "utf8");

  it("fails arbitrary text sizes, line heights, letter spacing and widths outside src/components/ui", () => {
    const problems = componentProblems(real, [
      {
        path: "src/features/a.tsx",
        text: '<p className="text-[13px] sm:leading-[1.4] tracking-[0.02em]" />\n<div className="max-w-[42rem]" />',
      },
    ]);
    expect(problems).toEqual([
      expect.stringContaining('src/features/a.tsx:1  "text-[13px]"'),
      expect.stringContaining('src/features/a.tsx:1  "leading-[1.4]"'),
      expect.stringContaining('src/features/a.tsx:1  "tracking-[0.02em]"'),
      expect.stringContaining('src/features/a.tsx:2  "max-w-[42rem]"'),
    ]);
  });

  it("names the type styles and widths from globals.css as the fix", () => {
    const [problem] = componentProblems(real, [{ path: "src/app/b.tsx", text: '<p className="text-[13px]" />' }]);
    expect(problem).toContain("type-eyebrow");
    expect(problem).toContain("max-w-prose, max-w-form, max-w-narrow");
  });

  it("passes the design system's own components, the allowlist, and named styles", () => {
    expect(
      componentProblems(real, [
        { path: "src/components/ui/c/c.tsx", text: '<p className="text-[13px] max-w-[42rem]" />' },
        { path: "src/features/d.tsx", text: '<div className="max-w-[calc(100vw-2rem)] type-meta max-w-form text-body" />' },
      ]),
    ).toEqual([]);
  });
});

describe("componentProblems: every other arbitrary value (BIG-82)", () => {
  const real = readFileSync("src/app/globals.css", "utf8");
  const values = (problems: string[]) => problems.map((problem: string) => /"([^"]+)"/.exec(problem)?.[1]);

  it("fails arbitrary spacing and sizes outside src/components/ui, a negative one included", () => {
    const problems = componentProblems(real, [
      { path: "src/features/a.tsx", text: '<div className="p-[13px] sm:w-[240px] -my-[19px] size-[72px]" />' },
    ]);
    expect(values(problems)).toEqual(["p-[13px]", "w-[240px]", "-my-[19px]", "size-[72px]"]);
    expect(problems[0]).toContain("use the spacing scale");
  });

  it("leaves variants with brackets alone: they pick when a class applies, not a value", () => {
    const text =
      '<a className="aria-[current=page]:font-bold data-[state=open]:ring-2 group-data-[state=on]/item:text-heading @max-[18rem]:hidden max-[359px]:px-3 supports-[not(backdrop-filter:blur(0))]:bg-surface" />';
    expect(componentProblems(real, [{ path: "src/features/b.tsx", text }])).toEqual([]);
  });

  it("reports a type, width, radius or colour value once, under its own rule", () => {
    const problems = componentProblems(real, [
      { path: "src/features/c.tsx", text: '<p className="text-[13px] rounded-[3px] bg-[#fff]" />' },
    ]);
    expect(problems.filter((problem: string) => problem.includes("spacing scale"))).toEqual([]);
  });

  it("passes the design system's own components and the allowlist", () => {
    expect(
      componentProblems(real, [
        { path: "src/components/ui/d/d.tsx", text: '<div className="p-[13px] w-[240px]" />' },
        { path: "src/features/e.tsx", text: '<div className="lg:grid-cols-[minmax(0,1fr)_24rem] max-h-[55vh]" />' },
      ]),
    ).toEqual([]);
  });
});

describe("extensionProblems", () => {
  const app = `${css({ base: BASE, roles: ROLES })}\n/* @tokens dark */\n:root[data-theme="dark"] {\n--brand: var(--pink-400);\n}`;
  const extension = (base: string, roles: string, dark: string) =>
    `/* @tokens base */\n:root {\n${base}\n}\n/* @tokens roles */\n:root {\n${roles}\n}\n/* @tokens dark */\n@media (prefers-color-scheme: dark) {\n  :root {\n${dark}\n  }\n}`;

  it("passes tokens copied from globals.css, a subset included", () => {
    expect(
      extensionProblems({
        css: app,
        extensionCss: extension("--pink-800: #4f1135;", "--brand: var(--pink-800);", "--brand: var(--pink-400);"),
      }),
    ).toEqual([]);
  });

  it("fails a value that drifted, light or dark, and a token globals.css doesn't have", () => {
    const problems = extensionProblems({
      css: app,
      extensionCss: extension("--pink-800: #4f1136;", "--brand: var(--pink-800);\n--fg: #2a0a1d;", "--brand: var(--pink-300);"),
    });
    expect(problems).toEqual([
      "extension/src/styles.css: --pink-800 in its base or roles block is #4f1136; src/app/globals.css says #4f1135",
      "extension/src/styles.css: --fg in its base or roles block isn't one of src/app/globals.css's",
      "extension/src/styles.css: --brand in its dark block is var(--pink-300); src/app/globals.css says var(--pink-400)",
    ]);
  });
});

describe("componentProblems: text links use Button's link looks (BIG-311)", () => {
  const real = readFileSync("src/app/globals.css", "utf8");
  const values = (problems: string[]) => problems.map((problem: string) => /"([^"]+)"/.exec(problem)?.[1]);

  it("fails underline classes in feature code, shared components and routes", () => {
    const problems = componentProblems(real, [
      { path: "src/features/a.tsx", text: '<a className="text-fg-brand underline underline-offset-4 hover:no-underline" />' },
      { path: "src/components/shared/b/b.tsx", text: '<a className="sm:hover:underline" />' },
      { path: "src/app/c/page.tsx", text: '<a className="underline-offset-2" />' },
    ]);
    expect(values(problems)).toEqual(["underline", "underline-offset-4", "no-underline", "underline", "underline-offset-2"]);
  });

  it("names Button's link, inline and muted variants as the fix", () => {
    const [problem] = componentProblems(real, [{ path: "src/features/d.tsx", text: '<a className="underline" />' }]);
    expect(problem).toContain('variant "link"');
    expect(problem).toContain('"inline"');
    expect(problem).toContain('"muted"');
  });

  it("passes the design system, stories and tests that assert a variant's classes, and words that only contain it", () => {
    expect(
      componentProblems(real, [
        { path: "src/components/ui/button/button.tsx", text: 'link: "underline underline-offset-4 hover:no-underline"' },
        { path: "src/features/e/e.stories.tsx", text: 'await expect(link).toHaveClass("underline");' },
        { path: "src/features/e/e.test.tsx", text: 'expect(link).toHaveClass("underline");' },
        { path: "src/features/f.tsx", text: "/** Show month, underlined at rest. */" },
      ]),
    ).toEqual([]);
  });
});
