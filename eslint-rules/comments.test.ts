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
