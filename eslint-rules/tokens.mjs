// Candy's design-token rules for component code (CODING_STANDARDS.md, "A new colour reuses the palette").
// Each looks in every string, template literal, and JSX text, so a class name in a constant counts as
// much as one in className. globals.test.ts checks globals.css itself.
import { readFileSync } from "node:fs";

/** Read once, on load, so a token added to globals.css needs no change here. */
const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");

/** Shadow utilities Bigfoot defines (`--shadow-<name>` in @theme); shadow-sm, shadow-xl… are Tailwind's grey. */
const SHADOWS = [...css.matchAll(/^\s*--shadow-([\w-]+):\s*var\(/gm)].map((m) => m[1]);
const TYPE_STYLES = [...css.matchAll(/^@utility (type-[\w-]+)/gm)].map((m) => m[1]);
const WIDTHS = [...css.matchAll(/^\s*--container-([\w-]+):/gm)].map((m) => `max-w-${m[1]}`);

const ALLOW_FIX = "a value none fits goes in the allow list of tokens/no-arbitrary-value in eslint.config.mjs, with why";

/**
 * A rule that reports every match of its patterns in the file's strings, template literals, and JSX
 * text. `patterns(context)` gives `{ pattern, fix }` pairs (each pattern global), and `keep(value)`
 * drops a match that isn't a problem. A match is reported once, though nested template literals see it twice.
 * @param {{ description: string, schema?: object[], patterns: (context: import("eslint").Rule.RuleContext) => { pattern: RegExp, fix: string, keep?: (value: string) => boolean }[] }} spec
 * @returns {import("eslint").Rule.RuleModule}
 */
function stringRule({ description, schema = [], patterns }) {
  return {
    meta: { type: "problem", docs: { description }, messages: { token: '"{{value}}": {{fix}}.' }, schema },
    create(context) {
      const { sourceCode } = context;
      const rules = patterns(context);
      const reported = new Set();
      const visit = (node) => {
        const text = sourceCode.getText(node);
        for (const { pattern, fix, keep = () => true } of rules) {
          for (const match of text.matchAll(pattern)) {
            const start = node.range[0] + match.index;
            if (!keep(match[0]) || reported.has(start)) continue;
            reported.add(start);
            const loc = { start: sourceCode.getLocFromIndex(start), end: sourceCode.getLocFromIndex(start + match[0].length) };
            context.report({ loc, messageId: "token", data: { value: match[0], fix } });
          }
        }
      };
      return {
        Literal: (node) => typeof node.value === "string" && visit(node),
        TemplateLiteral: visit,
        JSXText: visit,
      };
    },
  };
}

const noRawColour = stringRule({
  description: "Colours come from the palette's tokens, never a raw hex, rgb(), or bracketed colour.",
  patterns: () => [
    { pattern: /#[0-9a-fA-F]{3,8}\b/g, fix: "use a colour token (e.g. text-heading, bg-card)" },
    { pattern: /\brgba?\(/g, fix: "use a colour token or a CSS variable from globals.css" },
    { pattern: /\b(?:bg|text|border|ring|outline|fill|stroke|from|to|via)-\[(?:#|rgb|hsl)/g, fix: "use a colour token" },
  ],
});

const noAdHocRadius = stringRule({
  description: "Corners are rounded-card, rounded-control, or rounded-full, never a bracketed radius.",
  patterns: () => [{ pattern: /\brounded(?:-[trblse]{1,2})?-\[/g, fix: "use rounded-card (24px), rounded-control (8px) or rounded-full" }],
});

const brandShadows = stringRule({
  description: "Shadows are the ones globals.css defines, tinted with the brand, never Tailwind's grey sizes.",
  patterns: () => [
    {
      pattern: new RegExp(`(?<![\\w-])shadow-(?!(?:${[...SHADOWS, "none"].join("|")})(?![\\w-]))[\\w[]+`, "g"),
      fix: `use a shadow token: ${SHADOWS.map((s) => `shadow-${s}`).join(", ")}`,
    },
  ],
});

// Type and width values (text-[13px], max-w-[42rem]) have named styles in globals.css; every other one,
// the spacing scale. A bracketed variant, such as aria-[current=page]:, picks when a class applies, not
// a value, so it isn't one; nor are the radii and colours the rules above report.
const TYPE_VALUE = /(?<![\w-])(?:text|leading|tracking|max-w)-\[[^\]\s]+\]/g;
const OTHER_VALUE = /(?<![\w-])-?[a-z][\w-]*?-\[[^\]\s]+\](?=[\s"'`}]|$)/g;
const REPORTED_ELSEWHERE = /^-?(?:(?:text|leading|tracking|max-w)-\[|rounded(?:-[trblse]{1,2})?-\[|[\w-]+-\[(?:#|rgb|hsl))/;

const noArbitraryValue = stringRule({
  description: "No arbitrary values outside the design system: a type style, named width, spacing step, or token instead.",
  schema: [
    {
      type: "object",
      properties: { allow: { type: "array", items: { type: "string" }, uniqueItems: true } },
      additionalProperties: false,
    },
  ],
  patterns: (context) => {
    const allowed = new Set(context.options[0]?.allow ?? []);
    return [
      {
        pattern: TYPE_VALUE,
        fix: `use a type style (${TYPE_STYLES.join(", ")}) or a named width (${WIDTHS.join(", ")}); ${ALLOW_FIX}`,
        keep: (value) => !allowed.has(value),
      },
      {
        pattern: OTHER_VALUE,
        fix: `use the spacing scale (w-60 is 240px, h-18 is 72px) or a token; ${ALLOW_FIX}`,
        keep: (value) => !allowed.has(value) && !REPORTED_ELSEWHERE.test(value),
      },
    ];
  },
});

// A text link's classes: underline, underline-offset-4, hover:no-underline. Feature code draws a link
// with Button's link looks instead, so every link has the same hover and focus ring.
const noLinkClasses = stringRule({
  description: "Text links use Button's link looks, not their own underline classes.",
  patterns: () => [
    {
      pattern: /(?<![\w-])(?:no-)?underline(?:-offset-[\w.[\]]+)?(?![\w-])/g,
      fix: 'use <Button asChild> with variant "link" (a CTA link), "inline" (a link in a sentence) or "muted" (a footer\'s or banner\'s link)',
    },
  ],
});

export const tokensPlugin = {
  meta: { name: "tokens" },
  rules: {
    "no-raw-colour": noRawColour,
    "no-ad-hoc-radius": noAdHocRadius,
    "brand-shadows": brandShadows,
    "no-arbitrary-value": noArbitraryValue,
    "no-link-classes": noLinkClasses,
  },
};
