#!/usr/bin/env node
// Candy design tokens (the colour tokens in .claude/skills/typeui-design-system/). Two checks:
// - Components use token utilities, never raw colours or ad-hoc radii, and outside
//   src/components/ui, the named type styles and content widths, never text-[…], leading-[…],
//   tracking-[…] or max-w-[…] (BIG-238, BIG-261), and the spacing scale, never any other
//   arbitrary value such as p-[13px] or w-[240px] (BIG-82), and Button's link looks, never a copy of
//   their underline classes (BIG-311).
// - src/app/globals.css keeps its two tiers: hex values only in the base block, no base step
//   repeated, and no token that nothing uses.
// - The Chrome extension's stylesheet (extension/src/styles.css) copies globals.css's tokens, which
//   Chrome can't import without a build: each one it declares has the app's value, light and dark.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const CSS_PATH = "src/app/globals.css";
const EXTENSION_CSS_PATH = "extension/src/styles.css";
const ROOTS = ["src/components", "src/features", "src/hooks", "src/app"];
const EXTENSIONS = /\.(tsx|ts|jsx|js)$/;
const RAW_COLOUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(/g;

/** Tailwind utilities that take a colour, so `bg-card` or `hover:border-line/50` uses `--card` or `--line`. */
const COLOUR_UTILITIES = "bg|text|border(?:-[a-z])?|ring|outline|fill|stroke|from|to|via|divide|decoration|caret|accent|placeholder";

/** The body of the block that follows `/* @tokens <name> *\/` in globals.css, comments removed. */
export function tokenBlock(css, name) {
  const start = css.indexOf(`/* @tokens ${name} */`);
  if (start < 0) return "";
  const open = css.indexOf("{", start);
  let depth = 0;
  let end = open;
  for (; end < css.length; end++) {
    if (css[end] === "{") depth++;
    if (css[end] === "}" && --depth === 0) break;
  }
  return stripComments(css.slice(open + 1, end));
}

/** The `--name: value;` declarations in a block body (nested blocks included). */
export function declarations(body) {
  return [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => ({ name: m[1], value: m[2].trim() }));
}

function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, "");
}

/** Raw colours outside the base block: a role must point at a base step instead. */
function rawColoursOutsideBase(css) {
  const base = tokenBlock(css, "base");
  const rest = stripComments(css).replace(base, "");
  return [...new Set(rest.match(RAW_COLOUR) ?? [])].map(
    (value) => `${CSS_PATH}: "${value}" outside the base block; point the token at a base step (var(--pink-800))`,
  );
}

/** Base steps sharing a value: one colour, one name. */
function repeatedBaseSteps(css) {
  const seen = new Map();
  return declarations(tokenBlock(css, "base")).flatMap(({ name, value }) => {
    const key = value.toLowerCase();
    const first = seen.get(key);
    seen.set(key, first ?? name);
    return first ? [`${CSS_PATH}: --${name} repeats --${first} (${value}); keep one base step per colour`] : [];
  });
}

/** How each token is reached as a Tailwind utility, from @theme inline: `--color-card: var(--card)` → bg-card… */
function utilityPatterns(css) {
  const patterns = new Map();
  for (const { name, value } of declarations(tokenBlock(css, "theme"))) {
    const token = /^var\(--([\w-]+)\)$/.exec(value)?.[1];
    if (!token) continue;
    const utility = name.startsWith("color-") ? `(?:${COLOUR_UTILITIES})-${name.slice("color-".length)}` : name; // shadow-xs, radius-… are utilities by their own name
    patterns.set(token, new RegExp(`(?<![\\w-])${utility}(?:/\\d+)?(?![\\w-])`));
  }
  return patterns;
}

/** Base and role tokens that no stylesheet, component or story uses. shadcn's theme variables are exempt. */
function unusedTokens(css, sources) {
  const defined = [...declarations(tokenBlock(css, "base")), ...declarations(tokenBlock(css, "roles"))].map((d) => d.name);
  const theme = tokenBlock(css, "theme");
  // Uses in globals.css: var(--x) anywhere but the @theme mapping, whose only job is to expose it.
  const cssUses = stripComments(css).replace(theme, "");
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

/**
 * What's wrong with globals.css's colour tiers, one line each.
 * @param {{ css: string, sources: string[] }} input globals.css, and the text of every file that may use a token.
 */
export function paletteProblems({ css, sources }) {
  return [...rawColoursOutsideBase(css), ...repeatedBaseSteps(css), ...unusedTokens(css, sources)];
}

/** name → value, whitespace collapsed, for a token block's declarations. */
function tokenValues(css, ...blocks) {
  return new Map(
    blocks.flatMap((name) => declarations(tokenBlock(css, name))).map(({ name, value }) => [name, value.replace(/\s+/g, " ")]),
  );
}

/**
 * The extension's tokens that differ from the app's, one line each: its base and roles blocks against
 * globals.css's, and its dark block against globals.css's dark block.
 * @param {{ css: string, extensionCss: string }} input globals.css and the extension's stylesheet.
 */
export function extensionProblems({ css, extensionCss }) {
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

// Shadow utilities Bigfoot defines (`--shadow-<name>` in globals.css's @theme). Tailwind's other
// built-in sizes (shadow-sm, shadow-xl…) would compile with Tailwind's grey, not the brand tint.
function componentRules(css) {
  const shadows = [...css.matchAll(/^\s*--shadow-([\w-]+):\s*var\(/gm)].map((m) => m[1]);
  return [
    { pattern: /#[0-9a-fA-F]{3,8}\b/, fix: "use a colour token (e.g. text-heading, bg-card)" },
    { pattern: /\brgba?\(/, fix: "use a colour token or a CSS variable from globals.css" },
    { pattern: /\b(?:bg|text|border|ring|outline|fill|stroke|from|to|via)-\[(?:#|rgb|hsl)/, fix: "use a colour token" },
    { pattern: /\brounded(?:-[trblse]{1,2})?-\[/, fix: "use rounded-card (24px), rounded-control (8px) or rounded-full" },
    {
      pattern: new RegExp(`(?<![\\w-])shadow-(?!(?:${[...shadows, "none"].join("|")})(?![\\w-]))[\\w[]+`),
      fix: `use a shadow token: ${shadows.map((s) => `shadow-${s}`).join(", ")}`,
    },
  ];
}

/** The design system's own components, which may size type and widths as their primitives need. */
const DESIGN_SYSTEM = "src/components/ui/";

/** Arbitrary values outside the design system that no named type style, width, spacing step, or token fits, and why. */
export const ARBITRARY_ALLOWED = new Set([
  // A dropdown never wider than a phone's screen, less a 1rem gutter each side (account menu, progress filter).
  "max-w-[calc(100vw-2rem)]",
  // Home's interviews card width (380px), so its story shows the calendar as Home does.
  "max-w-[23.75rem]",

  // Grid tracks: a page's columns, which no spacing step or token names. minmax(0,…) lets a column
  // shrink below its content instead of pushing the page wider.
  "grid-cols-[minmax(0,1fr)_23.75rem]", // Home: the cards, then the interviews card at its 380px.
  "grid-cols-[minmax(0,1fr)_24rem]", // An application page: its cards, then Details.
  "grid-cols-[minmax(0,2fr)_minmax(0,1fr)]", // The journey: Where things stand, then Interviews.
  "grid-cols-[minmax(0,1fr)_300px]", // The landing hero: its words, then Bigfoot at 300px.
  "grid-cols-[minmax(0,1fr)_auto]", // An interview's heading: its title, then its controls.
  "grid-cols-[2fr_1fr]", // The landing footer: Bigfoot's line, then its links.
  "grid-cols-[184px_minmax(0,1fr)_16px]", // Home's applications rows: badge, names, chevron.
  "grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]", // An interview's progress: as many 9rem steps as fit.
  "grid-cols-[repeat(auto-fill,minmax(160px,1fr))]", // The illustrations story: as many sprites as fit.

  // Bigfoot placed against the edge of what he leans on, measured from the sprite's own drawing.
  "bottom-[calc(100%-4px)]", // Paws resting 4px over a card's top edge (the landing hero, Link gone).
  "bottom-[calc(100%+17px)]", // Feet behind the interview page's card edge, clipped at its 8px.
  "left-[calc(100%-10px)]", // The passcode card's paw, 10px inside its right border.
  "right-[min(-1rem,calc((30rem-100vw)/2))]", // The passcode page's narrow Bigfoot, on the screen's edge.
  "h-[min(150px,calc(100%-1.25rem))]", // An empty notes card's Bigfoot: as tall as the card allows, up to 150px.

  // Sizes in em, which follow the text around them: no spacing step does.
  "pl-[0.06em]", // A date tile's month, nudged to sit optically centred under its letter spacing.
  "min-h-[1.6em]", // A status line that keeps one line of room (type-meta's line height) while empty.
  "align-[-0.2em]", // An arrow inline in a sentence, sitting on its baseline.

  // A share of the screen's height: a dialog's list scrolls inside it instead of past the screen.
  "max-h-[55vh]",
  // A dashed line: an Unscheduled interview's mark, drawn in the brand colour (UNSCHEDULED_MARK).
  "bg-[repeating-linear-gradient(90deg,var(--brand)_0_6px,transparent_6px_10px)]",
]);

// Type and width utilities with an arbitrary value: text-[13px], leading-[1.4], tracking-[0.02em],
// max-w-[42rem]. Feature code uses the type-* styles and named widths from globals.css instead.
function typeRule(css) {
  const styles = [...css.matchAll(/^@utility (type-[\w-]+)/gm)].map((m) => m[1]);
  const widths = [...css.matchAll(/^\s*--container-([\w-]+):/gm)].map((m) => `max-w-${m[1]}`);
  return {
    pattern: /(?<![\w-])(?:text|leading|tracking|max-w)-\[[^\]\s]+\]/g,
    fix: `use a type style (${styles.join(", ")}) or a named width (${widths.join(", ")}); a value none fits goes in ARBITRARY_ALLOWED in scripts/check-tokens.mjs, with why`,
  };
}

// Every other utility with an arbitrary value: p-[13px], w-[240px], h-[72px] (BIG-82). Feature code
// uses Tailwind's spacing scale (w-60, h-18) and the tokens instead. A variant with a bracket, such as
// aria-[current=page]: or @max-[18rem]:, picks when a class applies, not a value, so it isn't one;
// nor are the type, width, radius and colour values the rules above report.
const OTHER_ARBITRARY = /(?<![\w-])-?[a-z][\w-]*?-\[[^\]\s]+\](?=[\s"'`}]|$)/g;
const REPORTED_ELSEWHERE = /^-?(?:(?:text|leading|tracking|max-w)-\[|rounded(?:-[trblse]{1,2})?-\[|[\w-]+-\[(?:#|rgb|hsl))/;
const otherRule = {
  pattern: OTHER_ARBITRARY,
  fix: "use the spacing scale (w-60 is 240px, h-18 is 72px) or a token; a value none fits goes in ARBITRARY_ALLOWED in scripts/check-tokens.mjs, with why",
};

// A text link's classes outside the design system: underline, underline-offset-4, hover:no-underline
// (BIG-311). Feature code draws a link with Button's link looks instead, so every link has the same
// hover and focus ring. A story or test may assert the classes a variant draws, so they are let through.
const LINK_CLASS = /(?<![\w-])(?:no-)?underline(?:-offset-[\w.[\]]+)?(?![\w-])/g;
const ASSERTS_CLASSES = /\.(?:stories|test)\.tsx?$/;
const linkRule = {
  pattern: LINK_CLASS,
  fix: 'use <Button asChild> with variant "link" (a CTA link), "inline" (a link in a sentence) or "muted" (a footer\'s or banner\'s link)',
};

/** Link classes on one line of a file outside the design system, unless it is a story or test. */
function linkClasses(path, line) {
  return ASSERTS_CLASSES.test(path) ? [] : [...line.matchAll(linkRule.pattern)].map((m) => m[0]);
}

/** Arbitrary values matching `pattern` on one line, less the allowed ones. */
function arbitraryValues(line, pattern) {
  return [...line.matchAll(pattern)].map((m) => m[0]).filter((value) => !ARBITRARY_ALLOWED.has(value));
}

/** Raw colours, ad-hoc radii, grey shadows, and outside the design system any arbitrary value or link class, in component code. */
export function componentProblems(css, files) {
  const rules = componentRules(css);
  const type = typeRule(css);
  return files.flatMap(({ path, text }) =>
    text.split("\n").flatMap((line, i) => {
      const where = `${path}:${i + 1}`;
      const found = rules.flatMap(({ pattern, fix }) => {
        const match = line.match(pattern);
        return match ? [`${where}  "${match[0]}"  ${fix}`] : [];
      });
      if (path.startsWith(DESIGN_SYSTEM)) return found;
      const other = arbitraryValues(line, otherRule.pattern).filter((value) => !REPORTED_ELSEWHERE.test(value));
      return [
        ...found,
        ...arbitraryValues(line, type.pattern).map((value) => `${where}  "${value}"  ${type.fix}`),
        ...other.map((value) => `${where}  "${value}"  ${otherRule.fix}`),
        ...linkClasses(path, line).map((value) => `${where}  "${value}"  ${linkRule.fix}`),
      ];
    }),
  );
}

function* walk(dir, extensions) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* walk(path, extensions);
    else if (extensions.test(name)) yield path;
  }
}

function read(paths) {
  return paths.map((path) => ({ path: relative(".", path), text: readFileSync(path, "utf8") }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const css = readFileSync(CSS_PATH, "utf8");
  const components = read(ROOTS.flatMap((root) => [...walk(root, EXTENSIONS)]));
  const users = read(
    ["src", ".storybook"].flatMap((root) => [...walk(root, /\.(tsx|ts|mdx|css)$/)]).filter((path) => !path.endsWith("globals.css")),
  );
  const extensionCss = readFileSync(EXTENSION_CSS_PATH, "utf8");
  const problems = [
    ...componentProblems(css, components),
    ...paletteProblems({ css, sources: users.map((file) => file.text) }),
    ...extensionProblems({ css, extensionCss }),
  ];
  if (problems.length) {
    console.error(problems.join("\n"));
    console.error(`\n${problems.length} design-token problem(s). Spec: the colour tokens in .claude/skills/typeui-design-system/`);
    process.exit(1);
  }
  console.log("Design tokens: OK");
}
