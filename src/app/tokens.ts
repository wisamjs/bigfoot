// Reads the token blocks globals.css marks `/* @tokens <name> */`: Storybook's token page
// (.storybook/tokens.tsx) draws them, and globals.test.ts checks them.

export type Declaration = { name: string; value: string };

/** The text with every CSS comment removed. */
export function stripComments(text: string) {
  return text.replaceAll(/\/\*[\s\S]*?\*\//g, "");
}

/** The body of the block that follows `/* @tokens <name> *\/` in `css`, comments removed; "" when there is none. */
export function tokenBlock(css: string, name: string) {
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

/** The `--name: value;` declarations in a block body, nested blocks included. */
export function declarations(body: string): Declaration[] {
  return [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => ({ name: m[1], value: m[2].trim() }));
}

/** The declarations of the block `css` marks `@tokens <name>`. */
export function tokens(css: string, name: string) {
  return declarations(tokenBlock(css, name));
}
