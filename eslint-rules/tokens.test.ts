import { ESLint, RuleTester } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";
import { tokensPlugin } from "./tokens.mjs";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({ languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } });
const rule = (name: string) => tokensPlugin.rules[name as keyof typeof tokensPlugin.rules];
/** One error per value, in order, each naming its value. */
const errors = (...values: string[]) => values.map((value) => ({ message: new RegExp(`^"${value.replaceAll(/[[\]()]/g, "\\$&")}": `) }));

ruleTester.run("tokens/no-raw-colour", rule("no-raw-colour"), {
  valid: ['const a = <div className="bg-card text-heading hover:border-line/50" />;', 'const a = "bg-surface";'],
  invalid: [
    // A class name in a constant counts as one in className.
    { code: 'const a = "#fff";', errors: [{ message: /^"#fff": use a colour token \(e\.g\. text-heading, bg-card\)/ }] },
    { code: "const a = `color: rgba(0, 0, 0, ${o})`;", errors: [{ message: /^"rgba\(": use a colour token or a CSS variable/ }] },
    { code: "const a = <p>#4f1135</p>;", errors: errors("#4f1135") },
    {
      code: 'const a = <div className="bg-[rgb(0,0,0)]" />;',
      errors: [{ message: /^"bg-\[rgb": use a colour token/ }, { message: /rgb/ }],
    },
  ],
});

ruleTester.run("tokens/no-ad-hoc-radius", rule("no-ad-hoc-radius"), {
  valid: ['const a = <div className="rounded-card rounded-control rounded-full" />;'],
  invalid: [
    {
      code: 'const a = <div className="rounded-[3px] sm:rounded-tl-[2px]" />;',
      errors: [
        { message: /^"rounded-\[": use rounded-card \(24px\), rounded-control \(8px\) or rounded-full/ },
        { message: /rounded-tl-\[/ },
      ],
    },
  ],
});

ruleTester.run("tokens/brand-shadows", rule("brand-shadows"), {
  valid: ['const a = <div className="shadow-md shadow-none bg-card" />;'],
  invalid: [
    {
      code: 'const a = "shadow-sm hover:shadow-[0_0_1px]";',
      errors: [{ message: /^"shadow-sm": use a shadow token: shadow-/ }, { message: /shadow-\[/ }],
    },
  ],
});

const allow = [{ allow: ["max-w-[calc(100vw-2rem)]", "grid-cols-[minmax(0,1fr)_24rem]", "max-h-[55vh]"] }];

ruleTester.run("tokens/no-arbitrary-value", rule("no-arbitrary-value"), {
  valid: [
    { code: 'const a = <div className="max-w-[calc(100vw-2rem)] type-meta max-w-form text-body" />;', options: allow },
    { code: 'const a = <div className="lg:grid-cols-[minmax(0,1fr)_24rem] max-h-[55vh]" />;', options: allow },
    // Variants with brackets pick when a class applies, not a value.
    'const a = <a className="aria-[current=page]:font-bold data-[state=open]:ring-2 group-data-[state=on]/item:text-heading @max-[18rem]:hidden max-[359px]:px-3 supports-[not(backdrop-filter:blur(0))]:bg-surface" />;',
    // A type, width, radius or colour value is reported once, under its own rule: radius and colour aren't this one's.
    'const a = <p className="rounded-[3px] bg-[#fff]" />;',
  ],
  invalid: [
    {
      code: 'const a = <p className="text-[13px] sm:leading-[1.4] tracking-[0.02em]" />;\nconst b = <div className="max-w-[42rem]" />;',
      errors: errors("text-[13px]", "leading-[1.4]", "tracking-[0.02em]", "max-w-[42rem]"),
    },
    {
      code: 'const a = <div className="p-[13px] sm:w-[240px] -my-[19px] size-[72px]" />;',
      errors: errors("p-[13px]", "w-[240px]", "-my-[19px]", "size-[72px]"),
    },
    // Only the listed values are allowed: a near miss is not.
    { code: 'const a = "max-h-[56vh]";', options: allow, errors: errors("max-h-[56vh]") },
    // A value split around an interpolation is still seen whole.
    { code: "const a = `w-[${n}px]`;", errors: errors("w-[${n}px]".replaceAll("$", "\\$")) },
    // A type value is reported under its type fix, not the spacing scale's.
    {
      code: 'const a = "text-[13px]";',
      errors: [{ message: /use a type style \(type-[\s\S]*type-eyebrow[\s\S]*max-w-prose, max-w-form, max-w-narrow/ }],
    },
    {
      code: 'const a = "p-[13px]";',
      errors: [{ message: /use the spacing scale .*allow list of tokens\/no-arbitrary-value in eslint\.config\.mjs, with why/ }],
    },
  ],
});

ruleTester.run("tokens/no-link-classes", rule("no-link-classes"), {
  valid: ["/** Show month, underlined at rest. */\nconst a = 1;", 'const a = "underlined";'],
  invalid: [
    {
      code: 'const a = <a className="text-fg-brand underline underline-offset-4 hover:no-underline sm:hover:underline underline-offset-2" />;',
      errors: errors("underline", "underline-offset-4", "no-underline", "underline", "underline-offset-2"),
    },
    { code: 'const a = "underline";', errors: [{ message: /variant "link" .*"inline" .*"muted"/ }] },
  ],
});

// Which files each rule covers is eslint.config.mjs's choice, so these lint through the real config,
// as real files: the TypeScript project service refuses a path it doesn't know.
const BUTTON = "src/components/ui/button/button.tsx";
const SHARED = "src/components/shared/application-next/application-next.tsx";

describe("eslint.config.mjs runs the token rules", () => {
  // Only the token rules, without the TypeScript project service the type-checked rules need:
  // starting it took over 60s on a loaded CI runner.
  const eslint = new ESLint({
    ruleFilter: ({ ruleId }) => ruleId.startsWith("tokens/"),
    overrideConfig: { languageOptions: { parserOptions: { projectService: false } } },
  });
  const ruleIds = async (code: string, filePath: string) => {
    const [result] = await eslint.lintText(code, { filePath });
    return result.messages.map((m) => m.ruleId).filter((id) => id?.startsWith("tokens/"));
  };
  // The first lint loads eslint.config.mjs and its plugins, over 5s on a loaded CI runner, so it
  // happens here rather than in the first case.
  beforeAll(async () => {
    await eslint.lintText("", { filePath: BUTTON });
  }, 60_000);

  it("on raw colours, radii and shadows everywhere in component code, the design system included", async () => {
    const code = 'export const a = "#fff rounded-[3px] shadow-sm";\n';
    for (const file of [BUTTON, SHARED, "src/features/applications/sort-menu/sort-menu.tsx", "src/app/(auth)/sign-in/page.tsx"]) {
      expect(await ruleIds(code, file)).toEqual(["tokens/no-raw-colour", "tokens/no-ad-hoc-radius", "tokens/brand-shadows"]);
    }
  });

  it("on arbitrary values and link classes outside the design system only", async () => {
    const code = 'export const a = "p-[13px] text-[13px] underline";\n';
    expect(await ruleIds(code, BUTTON)).toEqual([]);
    expect(await ruleIds(code, SHARED)).toEqual(["tokens/no-arbitrary-value", "tokens/no-arbitrary-value", "tokens/no-link-classes"]);
  });

  it("lets stories and tests assert a variant's link classes", async () => {
    const code = 'export const a = "underline";\n';
    expect(await ruleIds(code, "src/features/applications/sort-menu/sort-menu.stories.tsx")).toEqual([]);
    expect(await ruleIds(code, "src/features/applications/application-editor/application-editor.test.tsx")).toEqual([]);
  });

  it("allows each listed arbitrary value", async () => {
    expect(await ruleIds('export const a = "lg:grid-cols-[minmax(0,1fr)_24rem] max-h-[55vh]";\n', SHARED)).toEqual([]);
  });
});
