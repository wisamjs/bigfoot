import { RuleTester } from "eslint";
import { describe, it } from "vitest";
import { commentsPlugin } from "./comments.mjs";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester();
const ticket = [{ messageId: "ticket" }];

ruleTester.run("comments/no-ticket", commentsPlugin.rules["no-ticket"], {
  valid: [
    "// Read once, on load.\nconst a = 1;",
    'const name = "Fixed in BIG-12";',
    "// eslint-disable-next-line no-eval -- BIG-12 needs it\neval(a);",
    "#!/usr/bin/env node BIG-12\nconst a = 1;",
    "// @ts-expect-error BIG-12\nconst a = 1;",
    "// A big tile, not a ticket.\nconst a = 1;",
  ],
  invalid: [
    { code: "// Read once (BIG-12).\nconst a = 1;", output: "// Read once.\nconst a = 1;", errors: ticket },
    { code: "/** Read once (BIG-12). */\nconst a = 1;", output: "/** Read once. */\nconst a = 1;", errors: ticket },
    { code: "// BIG-12: read once.\nconst a = 1;", output: "// read once.\nconst a = 1;", errors: ticket },
    { code: "// Read once (BIG-12, BIG-13).\nconst a = 1;", output: "// Read once.\nconst a = 1;", errors: ticket },
    { code: "// Read once (BIG-12, a.md).\nconst a = 1;", output: "// Read once (a.md).\nconst a = 1;", errors: ticket },
    { code: "// Read once (a.md, BIG-12).\nconst a = 1;", output: "// Read once (a.md).\nconst a = 1;", errors: ticket },
    { code: "// Read once (BIG-12: on load).\nconst a = 1;", output: "// Read once (on load).\nconst a = 1;", errors: ticket },
    {
      code: "const a = <div>{/* Wide (BIG-12) */}</div>;",
      output: "const a = <div>{/* Wide */}</div>;",
      errors: ticket,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    // Anything else is left to fix by hand, as is a parenthetical that opens a line, which may end a sentence.
    { code: "// Since BIG-12, read once.\nconst a = 1;", output: null, errors: ticket },
    { code: "// Read\n// (BIG-12), once.\nconst a = 1;", output: null, errors: ticket },
    { code: "/**\n * Read\n * (BIG-12). Once.\n */\nconst a = 1;", output: null, errors: ticket },
  ],
});

const copy = [{ messageId: "copy" }];

ruleTester.run("comments/no-quoted-copy", commentsPlugin.rules["no-quoted-copy"], {
  valid: [
    "// The empty state's heading.\nconst a = 1;",
    '// Reads the "id" field, and "x-y".\nconst a = 1;',
    'const label = "Add application";',
    '// The rule (CODING_STANDARDS.md, "Comments"), as CODING_STANDARDS.md ("Comments") says.\nconst a = 1;',
    '// eslint-disable-next-line no-alert -- "Are you sure" is the browser\'s\nalert(a);',
  ],
  invalid: [
    { code: "// Shows “Reading the posting…” meanwhile.\nconst a = 1;", errors: copy },
    { code: '/** The "Add application" button. */\nconst a = 1;', errors: copy },
    { code: '// Says "Saved".\nconst a = 1;', errors: copy },
  ],
});

const long = [{ messageId: "long" }];

ruleTester.run("comments/max-lines", commentsPlugin.rules["max-lines"], {
  valid: [
    "// One.\n// Two.\n// Three.\nconst a = 1;",
    "/**\n * One.\n * Two.\n * Three.\n */\nconst a = 1;",
    "/** One. */\nconst a = 1;",
    "/**\n * One.\n * Two.\n * Three.\n * @param {string} a\n * @returns {number}\n */\nfunction f(a) {}",
    "const a = 1; // One.\nconst b = 2; // Two.\nconst c = 3; // Three.\nconst d = 4; // Four.",
    "// One.\n// Two.\n\n// Three.\n// Four.\nconst a = 1;",
    "// One.\n// Two.\n// Three.\n// eslint-disable-next-line no-eval -- a reason\neval(a);",
  ],
  invalid: [
    { code: "// One.\n// Two.\n// Three.\n// Four.\nconst a = 1;", errors: long },
    { code: "/**\n * One.\n * Two.\n * Three.\n * Four.\n */\nconst a = 1;", errors: long },
    { code: "/* One.\n   Two.\n   Three.\n   Four. */\nconst a = 1;", errors: long },
  ],
});

const description = [{ messageId: "description" }];
const tsx = { languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } };

ruleTester.run("comments/no-story-description", commentsPlugin.rules["no-story-description"], {
  valid: [
    { code: "// Server Actions are mocked.\n\nexport const Default = {};", ...tsx },
    { code: "export const Default = {\n  // The phone's width.\n  globals: {},\n};", ...tsx },
    { code: "// eslint-disable-next-line no-restricted-syntax -- a reason\nexport const Default = {};", ...tsx },
  ],
  invalid: [
    {
      code: "const a = 1;\n/** The empty list. */\nexport const Empty = {};",
      output: "const a = 1;\nexport const Empty = {};",
      errors: description,
      ...tsx,
    },
    {
      code: "const a = 1;\n// One.\n// Two.\nexport default a;",
      output: "const a = 1;\nexport default a;",
      errors: description,
      ...tsx,
    },
    {
      code: "const a = 1;\n/** The phone. */\n// eslint-disable-next-line no-restricted-syntax -- a reason\nexport const Phone = {};",
      output: "const a = 1;\n// eslint-disable-next-line no-restricted-syntax -- a reason\nexport const Phone = {};",
      errors: description,
      ...tsx,
    },
  ],
});
