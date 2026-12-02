// globals.css keeps its two colour tiers, and the extension's stylesheet, which Chrome loads without a
// build, copies its tokens, light and dark. `npm run test:extension` runs this file too, so the extension's
// CI job fails when its copy drifts. Component code's token rules are ESLint's (eslint-rules/tokens.mjs).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { stripComments, tokenBlock, tokens } from "@/app/tokens";

const CSS_PATH = "src/app/globals.css";
const EXTENSION_CSS_PATH = "extension/src/styles.css";
const RAW_COLOUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(/g;

/** Tailwind utilities that take a colour, so `bg-card` or `hover:border-line/50` uses `--card` or `--line`. */
const COLOUR_UTILITIES = "bg|text|border(?:-[a-z])?|ring|outline|fill|stroke|from|to|via|divide|decoration|caret|accent|placeholder";

/** Raw colours outside the base block: a role must point at a base step instead. */
function rawColoursOutsideBase(css: string) {
  const rest = stripComments(css).replace(tokenBlock(css, "base"), "");
  return [...new Set(rest.match(RAW_COLOUR) ?? [])].map(
    (value) => `${CSS_PATH}: "${value}" outside the base block; point the token at a base step (var(--pink-800))`,
  );
}

/** Base steps sharing a value: one colour, one name. */
function repeatedBaseSteps(css: string) {
  const seen = new Map<string, string>();
  return tokens(css, "base").flatMap(({ name, value }) => {
    const key = value.toLowerCase();
    const first = seen.get(key);
    seen.set(key, first ?? name);
    return first ? [`${CSS_PATH}: --${name} repeats --${first} (${value}); keep one base step per colour`] : [];
  });
}

/** How each token is reached as a Tailwind utility, from @theme inline: `--color-card: var(--card)` → bg-card… */
function utilityPatterns(css: string) {
  const patterns = new Map<string, RegExp>();
  for (const { name, value } of tokens(css, "theme")) {
    const token = /^var\(--([\w-]+)\)$/.exec(value)?.[1];
    if (!token) continue;
    // shadow-xs, radius-… are utilities by their own name.
    const utility = name.startsWith("color-") ? `(?:${COLOUR_UTILITIES})-${name.slice("color-".length)}` : name;
    patterns.set(token, new RegExp(`(?<![\\w-])${utility}(?:/\\d+)?(?![\\w-])`));
  }
  return patterns;
}

/** Base and role tokens that no stylesheet, component or story uses. shadcn's theme variables are exempt. */
function unusedTokens(css: string, sources: string[]) {
  const defined = [...tokens(css, "base"), ...tokens(css, "roles")].map((d) => d.name);
  // Uses in globals.css: var(--x) anywhere but the @theme mapping, whose only job is to expose it.
  const cssUses = stripComments(css).replace(tokenBlock(css, "theme"), "");
  const utilities = utilityPatterns(css);
  const code = sources.join("\n");
  return defined
    .filter((name) => {
      const asVar = `var(--${name})`;
      if (cssUses.includes(asVar) || code.includes(asVar)) return false;
      return !utilities.get(name)?.test(code);
    })
    .map((name) => `${CSS_PATH}: --${name} is unused; delete it, or use a role or base step that exists`);
}

/** What's wrong with globals.css's colour tiers, one line each, given the text of every file that may use a token. */
function paletteProblems({ css, sources }: { css: string; sources: string[] }) {
  return [...rawColoursOutsideBase(css), ...repeatedBaseSteps(css), ...unusedTokens(css, sources)];
}

/** name → value, whitespace collapsed, for the declarations of the named token blocks. */
function tokenValues(css: string, ...blocks: string[]) {
  return new Map(blocks.flatMap((block) => tokens(css, block)).map(({ name, value }) => [name, value.replaceAll(/\s+/g, " ")]));
}

/**
 * The extension's tokens that differ from the app's, one line each: its base and roles blocks against
 * globals.css's, and its dark block against globals.css's dark block.
 */
function extensionProblems({ css, extensionCss }: { css: string; extensionCss: string }) {
  const pairs = [
    { blocks: ["base", "roles"], app: tokenValues(css, "base", "roles") },
    { blocks: ["dark"], app: tokenValues(css, "dark") },
  ];
  return pairs.flatMap(({ blocks, app }) =>
    [...tokenValues(extensionCss, ...blocks)].flatMap(([name, value]) => {
      const expected = app.get(name);
      if (expected === value) return [];
      const where = `${EXTENSION_CSS_PATH}: --${name} in its ${blocks.join(" or ")} block`;
      return [expected === undefined ? `${where} isn't one of ${CSS_PATH}'s` : `${where} is ${value}; ${CSS_PATH} says ${expected}`];
    }),
  );
}

/** Every file under `dir` whose name matches `pattern`. */
function filesIn(dir: string, pattern: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return filesIn(path, pattern);
    return pattern.test(entry.name) ? [path] : [];
  });
}

/** A globals.css with the given base, role and theme declarations, in the real file's tiers. */
function css({ base = "", roles = "", theme = "", shadcn = "", rest = "" }) {
  return `/* @tokens base */\n:root {\n${base}\n}\n/* @tokens roles */\n:root {\n${roles}\n}\n/* @tokens shadcn */\n:root {\n${shadcn}\n}\n/* @tokens theme */\n@theme inline {\n${theme}\n}\n${rest}`;
}

const BASE = "--pink-800: #4f1135;\n--mauve-50: #faebf1;";
const ROLES = "--brand: var(--pink-800);\n--surface: var(--mauve-50);";
const THEME = "--color-brand: var(--brand);\n--color-surface: var(--surface);";

describe("globals.css", () => {
  it("keeps its colour tiers: raw colours in the base block only, one step per colour, every token used", () => {
    // This file's own examples would count as uses, so it is left out.
    const sources = ["src", ".storybook"]
      .flatMap((root) => filesIn(root, /\.(tsx|ts|mdx|css)$/))
      .filter((path) => path !== CSS_PATH && path !== "src/app/globals.test.ts")
      .map((path) => readFileSync(path, "utf8"));
    expect(paletteProblems({ css: readFileSync(CSS_PATH, "utf8"), sources })).toEqual([]);
  });

  it("has its tokens copied exactly by the extension's stylesheet", () => {
    expect(extensionProblems({ css: readFileSync(CSS_PATH, "utf8"), extensionCss: readFileSync(EXTENSION_CSS_PATH, "utf8") })).toEqual([]);
  });
});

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
        rest: ".x { fill: rgba(0, 0, 0, 0.5); background: var(--card); }",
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
        rest: ".y { fill: var(--soft); }",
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

describe("tokenBlock", () => {
  it("is empty for a block globals.css doesn't mark", () => {
    expect(tokenBlock(css({ base: BASE }), "missing")).toBe("");
  });
});
