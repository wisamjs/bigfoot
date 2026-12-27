import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import eslintReact from "@eslint-react/eslint-plugin";
import jsxA11y from "eslint-plugin-jsx-a11y";
import testingLibrary from "eslint-plugin-testing-library";
import jestDom from "eslint-plugin-jest-dom";
import unicorn from "eslint-plugin-unicorn";
import boundaries from "eslint-plugin-boundaries";
import eslintComments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import prettier from "eslint-config-prettier/flat";
import { readdirSync } from "node:fs";
import { commentsPlugin, settings as commentSettings } from "./eslint-rules/comments.mjs";
import { tokensPlugin } from "./eslint-rules/tokens.mjs";

// Rule groups and what each guards are listed in CODING_STANDARDS.md ("Lint rule groups").

/** A shared config with every rule it turns on raised to "error", so nothing stays a warning. */
function asErrors(config) {
  const rules = Object.fromEntries(
    Object.entries(config.rules ?? {}).map(([name, setting]) => {
      const [level, ...options] = Array.isArray(setting) ? setting : [setting];
      const off = level === "off" || level === 0;
      return [name, off ? setting : ["error", ...options]];
    }),
  );
  return { ...config, rules };
}

const typeScriptFiles = ["src/**/*.{ts,tsx}"];
const componentTestFiles = ["**/*.test.tsx"];

// bundle-barrel-imports: no `export *` barrels for modules to import through. A shared constant,
// since a later no-restricted-syntax setting replaces an earlier one rather than adding to it.
const noBarrels = {
  selector: "ExportAllDeclaration",
  message: "No barrel files: export each name from its own module, and import it from there.",
};

// A story's dates come from its fixed now, never the real clock: a date built as the file loads is
// outside fixNow's reach (.storybook/fixed-now.ts), so a story dated that way drifts with the day it
// runs (the interview calendar failed on the last two days of every month).
const realClockFix = "Date stories from NOW or on() in src/test/pages.ts, not the real clock.";
const noRealClock = [
  { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: `new Date() reads the real clock. ${realClockFix}` },
  {
    selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
    message: `Date.now() reads the real clock. ${realClockFix}`,
  },
];

// The design system's components, never their raw elements, outside src/components/ui
// (CODING_STANDARDS.md, "Where code goes"): each element named here has a component that gives it
// Candy's look, states, and a story. The one element let through is below, with why.
const DESIGN_SYSTEM_ELEMENTS = {
  button: "Button (variant link for a text link, row for a menu row), EditButton, or TableSortButton",
  // A hidden field has no look, so it isn't the design system's: <input type="hidden">.
  "input:not(:has(JSXAttribute[name.name='type'][value.value='hidden']))": "Input, PasswordInput, Checkbox, or Switch",
  select: "Select",
  textarea: "Textarea",
  dialog: "Modal, Dialog, or Drawer",
  table: "Table",
};
const CARD_CLASS = String.raw`/(^|\s)card(\s|$)/`;
const designSystemOnly = [
  ...Object.entries(DESIGN_SYSTEM_ELEMENTS).map(([element, use]) => {
    const [name] = element.split(":");
    return {
      selector: `JSXOpeningElement[name.name=${element.includes(":") ? `'${name}']${element.slice(name.length)}` : `'${name}']`}`,
      message: `Use the design system's ${use} from "@/components/ui", not a raw <${name}>. A need it doesn't meet starts as a design-system component with a story.`,
    };
  }),
  ...["Literal[value", "TemplateElement[value.raw"].map((node) => ({
    selector: `JSXAttribute[name.name='className'] ${node}=${CARD_CLASS}]`,
    message: 'Use Card from "@/components/ui" (asChild for a <section> or <li>), not the card class.',
  })),
];
const outsideDesignSystem = ["src/components/shared/**/*.tsx", "src/features/**/*.tsx", "src/app/**/*.tsx"];

// Design tokens in component code (CODING_STANDARDS.md, "A new colour reuses the palette"); globals.test.ts checks globals.css.
const componentCode = ["src/{components,features,hooks,app}/**/*.{ts,tsx,js,jsx}"];
// Arbitrary values outside the design system that no named type style, width, spacing step, or token fits, and why.
const ALLOWED_ARBITRARY_VALUES = [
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
  "grid-cols-[minmax(0,1fr)_auto_auto]", // Reports' Needs a nudge rows: names, the wait, its action.
  "grid-cols-[minmax(0,max-content)_minmax(2rem,1fr)_auto]", // Reports' bar rows: a name as wide as the longest, the bar, its number.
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
];

// Entry points. A later no-restricted-imports setting replaces an earlier one rather than adding
// to it, so each files block lists every pattern it needs.
/** One folder per feature, each with its own index.ts. */
const FEATURES = readdirSync(new URL("src/features", import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const intoDesignSystem = { regex: "^@/components/ui/", message: 'Import the design system from "@/components/ui".' };
const intoShared = { regex: "^@/components/shared/", message: 'Import shared components from "@/components/shared".' };
/** A path into a feature other than `own`, past its index.ts. */
function intoFeature(own) {
  return {
    regex: own ? `^@/features/(?!${own}/)[^/]+/` : "^@/features/[^/]+/",
    message: 'Import another feature from its index.ts: "@/features/<feature>".',
  };
}
function byAlias(path) {
  return { regex: String.raw`^\.`, message: `Import by alias, not relative path: "${path}".` };
}

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // Inline disables: each names its rule and says why after `--`, and one that no longer
  // silences anything is an error (CODING_STANDARDS.md, "Lint rule groups").
  { linterOptions: { reportUnusedDisableDirectives: "error" } },
  asErrors(eslintComments.recommended),
  {
    rules: {
      "@eslint-community/eslint-comments/require-description": ["error", { ignore: ["eslint-enable"] }],
      // A disable at the top of a file covers the whole file on purpose.
      "@eslint-community/eslint-comments/disable-enable-pair": ["error", { allowWholeFile: true }],
    },
  },

  // Comments: no ticket numbers, TODOs, or quoted copy, at most three lines, and no story descriptions
  // (CODING_STANDARDS.md, "Comments"). Settings come from comment-rules.json, which
  // scripts/check-comments.py shares for the files ESLint doesn't lint.
  {
    ignores: commentSettings.ignore.map((folder) => `${folder}**`),
    plugins: { comments: commentsPlugin },
    rules: {
      "comments/no-ticket": "error",
      "comments/no-quoted-copy": "error",
      "comments/max-lines": "error",
      "no-warning-comments": ["error", { terms: commentSettings.warningTerms, location: "anywhere" }],
    },
  },
  { files: ["**/*.stories.tsx"], rules: { "comments/no-story-description": "error" } },
  // capture.mjs's header is the usage text its --help prints.
  { files: ["scripts/capture.mjs"], rules: { "comments/max-lines": "off" } },

  // Complexity: no function with more than 10 independent paths through it
  // (CODING_STANDARDS.md, "Lint rule groups"). Every linted file, tests and scripts included;
  // Ruff's C901 does the same for Python.
  { rules: { complexity: ["error", 10] } },

  // React: ESLint React's type-checked TypeScript preset.
  {
    ...asErrors(eslintReact.configs["recommended-type-checked"]),
    files: typeScriptFiles,
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  // Turns off the eslint-plugin-react and react-hooks rules (from eslint-config-next) that
  // ESLint React also reports, such as set-state-in-effect, static-components and purity, so no
  // problem is reported twice.
  { ...eslintReact.configs["disable-conflict-eslint-plugin-react"], files: typeScriptFiles },
  { ...eslintReact.configs["disable-conflict-eslint-plugin-react-hooks"], files: typeScriptFiles },
  // Except the two classic hooks rules: react-hooks keeps them, and ESLint React's copies go.
  {
    files: typeScriptFiles,
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      "@eslint-react/rules-of-hooks": "off",
      "@eslint-react/exhaustive-deps": "off",
      // static-components reports the same nested component.
      "@eslint-react/no-nested-component-definitions": "off",
    },
  },

  // Performance: the vercel-react-best-practices rules a linter can check
  // (CODING_STANDARDS.md, "Performance rules"). The rest of that skill is checked in review.
  {
    files: typeScriptFiles,
    plugins: { unicorn },
    rules: {
      // rerender-memo-with-default-value, and a context value rebuilt on every render.
      "@eslint-react/no-unstable-default-props": "error",
      "@eslint-react/no-unstable-context-value": "error",
      // async-parallel: independent awaits in a loop run one after another.
      "no-await-in-loop": "error",
      "no-restricted-syntax": ["error", noBarrels],
      // js-tosorted-immutable: .sort() mutates, so it can change props or state in place.
      "unicorn/no-array-sort": "error",
      // js-set-map-lookups: Set#has over Array#includes for a fixed list checked repeatedly.
      "unicorn/prefer-set-has": "error",
      // js-flatmap-filter and js-combine-iterations: one pass instead of .map().flat().
      "unicorn/prefer-array-flat-map": "error",
      // js-early-exit: stop at the first match instead of filtering the whole array.
      "unicorn/prefer-array-find": "error",
      "unicorn/prefer-array-some": "error",
      // RegExp#test over String#match when only a yes or no is needed.
      "unicorn/prefer-regexp-test": "error",
    },
  },

  // Architecture: who may import whom (CODING_STANDARDS.md, "Where code goes"). Anything not
  // allowed below is an error, so a new link between features is a decision made here. Every
  // file in src belongs to an element (no-unknown-files), so a new folder can't slip past.
  {
    files: typeScriptFiles,
    plugins: { boundaries },
    settings: {
      "boundaries/elements": [
        { type: "ui", pattern: "src/components/ui", partialMatch: false },
        { type: "shared", pattern: "src/components/shared", partialMatch: false },
        { type: "hooks", pattern: "src/hooks", partialMatch: false },
        { type: "feature", pattern: "src/features/*", capture: ["feature"], partialMatch: false },
        { type: "lib", pattern: "src/lib", partialMatch: false },
        { type: "app", pattern: "src/app", partialMatch: false },
        { type: "test", pattern: "src/test", partialMatch: false },
      ],
      "boundaries/files": [
        // Next.js's root files: auth.ts, proxy.ts, instrumentation.ts and their tests.
        { category: "server", pattern: "src/*.ts" },
        { category: "test", pattern: "src/**/*.test.{ts,tsx}" },
        { category: "story", pattern: "src/**/*.stories.tsx" },
        { category: "action", pattern: "src/app/**/actions.ts" },
        // How dates read and how months fall, with no domain in them: the design system's calendars use them.
        { category: "dates", pattern: "src/lib/{format,calendar}.ts" },
      ],
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          // An import of a local file outside every element is reported too, not skipped.
          checkUnknownLocals: true,
          policies: [
            // The design system: anything that would make sense in a different app, with lib's dates.
            {
              from: { element: { type: "ui" } },
              allow: [{ to: { element: { types: { anyOf: ["ui", "hooks"] } } } }, { to: { file: { categories: "dates" } } }],
            },
            // Bigfoot's components more than one feature uses: the design system and the domain, never a feature.
            {
              from: { element: { type: "shared" } },
              allow: [{ to: { element: { types: { anyOf: ["ui", "shared", "hooks", "lib"] } } } }],
            },
            { from: { element: { type: "hooks" } }, allow: { to: { element: { type: "hooks" } } } },
            // Domain and server code, used by routes and components alike; lib/dal.ts reads the
            // session from auth.ts.
            {
              from: { element: { type: "lib" } },
              allow: [{ to: { element: { type: "lib" } } }, { to: { file: { categories: "server" } } }],
            },
            {
              from: { file: { categories: "server" } },
              allow: [{ to: { element: { type: "lib" } } }, { to: { file: { categories: "server" } } }],
            },
            // A feature builds on the design system, the shared components, the domain, and the
            // server actions it calls.
            {
              from: { element: { type: "feature" } },
              allow: [
                { to: { element: { types: { anyOf: ["ui", "shared", "hooks", "lib"] } } } },
                { to: { file: { categories: "action" } } },
              ],
            },
            // The only links between features. A component a second feature needs moves to
            // src/components/shared instead of adding a link; each link left says why it
            // hasn't.
            ...Object.entries({
              // shell is the frame pages sit in: the header, footer, wordmark, theme toggle, and the
              // views that Back returns to.
              account: ["shell"],
              applications: ["shell"],
              // Home borrows the applications feature's Next up card and NoApplications (whose Add
              // link is that feature's), and the interviews page's calendar until it comes off Home.
              home: ["applications", "interviews", "shell"],
              // The interviews page's Add interview is the applications feature's, as Home's is.
              interviews: ["applications", "shell"],
              journey: ["shell"],
              // Reports' Needs a nudge closes an application in the applications feature's Close dialog,
              // which needs that feature's interview answers and dates.
              reports: ["applications", "shell"],
              // The landing page draws the applications list as a picture; it moves to shared
              // later. Sign in is the auth feature's.
              landing: ["applications", "auth", "shell"],
              // The Demo shows every signed-in page's own component with its made-up data, so it needs
              // each feature that has one (docs/adr/0015).
              demo: ["account", "applications", "home", "interviews", "journey", "reports", "shell"],
            }).map(([from, to]) => ({
              from: { element: { type: "feature", captured: { feature: from } } },
              allow: { to: { element: { type: "feature", captured: { feature: to } } } },
            })),
            // Routes put it all together.
            {
              from: { element: { type: "app" } },
              allow: [
                { to: { element: { types: { anyOf: ["ui", "shared", "hooks", "feature", "lib", "app"] } } } },
                { to: { file: { categories: "server" } } },
              ],
            },
            // Stories keep their component's rules, and may also build their data with the test builders.
            { from: { file: { categories: "story" } }, allow: { to: { element: { type: "test" } } } },
            // Tests and their shared fixtures may reach anything.
            ...[{ file: { categories: "test" } }, { element: { type: "test" } }].map((from) => ({
              from,
              allow: [
                { to: { element: { types: { anyOf: ["ui", "shared", "hooks", "feature", "lib", "app", "test"] } } } },
                { to: { file: { categories: "server" } } },
              ],
            })),
          ],
        },
      ],
      "boundaries/no-unknown-files": "error",
    },
  },

  // One entry point each for the design system, the shared components, and every feature
  // (CODING_STANDARDS.md, "Where code goes"): code outside imports its index.ts; code inside imports the file
  // itself by alias, since its own index.ts makes an import cycle. Everywhere else in src imports by alias too.
  {
    files: typeScriptFiles,
    ignores: ["src/components/ui/**", "src/components/shared/**", "src/features/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [intoDesignSystem, intoShared, intoFeature(), byAlias("@/<folder>/<file>")] }],
    },
  },
  {
    files: ["src/components/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { regex: "^@/components/ui$", message: 'Inside the design system, import the file itself: "@/components/ui/<name>/<file>".' },
            byAlias("@/components/ui/<name>/<file>"),
          ],
        },
      ],
    },
  },
  {
    files: ["src/components/shared/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            intoDesignSystem,
            {
              regex: "^@/components/shared$",
              message: 'Inside the shared components, import the file itself: "@/components/shared/<name>/<file>".',
            },
            byAlias("@/components/shared/<name>/<file>"),
          ],
        },
      ],
    },
  },
  ...FEATURES.map((feature) => ({
    files: [`src/features/${feature}/**/*.{ts,tsx}`],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            intoDesignSystem,
            intoShared,
            intoFeature(feature),
            {
              regex: `^@/features/${feature}$`,
              message: `Inside a feature, import the file itself: "@/features/${feature}/<name>/<file>".`,
            },
            byAlias(`@/features/${feature}/<name>/<file>`),
          ],
        },
      ],
    },
  })),
  // The index.ts files themselves: named re-exports, one line per module, and nothing else.
  {
    files: ["src/components/ui/index.ts", "src/components/shared/index.ts", "src/features/*/index.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        noBarrels,
        {
          selector: "Program > :not(ExportNamedDeclaration[source])",
          message: 'An index.ts holds only `export { … } from "@/<folder>/<name>/<file>";`.',
        },
      ],
    },
  },

  // The design system's components outside it, tests aside: a test may render a bare element to probe a helper.
  {
    files: outsideDesignSystem,
    ignores: ["**/*.test.tsx"],
    rules: { "no-restricted-syntax": ["error", noBarrels, ...designSystemOnly] },
  },

  // Stories at a fixed now: no real clock in a story file, and outside the design system, its components.
  { files: ["**/*.stories.tsx"], rules: { "no-restricted-syntax": ["error", noBarrels, ...noRealClock] } },
  {
    files: outsideDesignSystem.map((glob) => glob.replace("*.tsx", "*.stories.tsx")),
    rules: { "no-restricted-syntax": ["error", noBarrels, ...noRealClock, ...designSystemOnly] },
  },

  // Design tokens: everywhere in component code, no raw colours, ad-hoc radii, or grey shadows; outside
  // the design system, no arbitrary values or link classes, though a story or test may assert a variant's.
  {
    files: componentCode,
    // Its examples of a broken palette are CSS, not classes.
    ignores: ["src/app/globals.test.ts"],
    plugins: { tokens: tokensPlugin },
    rules: { "tokens/no-raw-colour": "error", "tokens/no-ad-hoc-radius": "error", "tokens/brand-shadows": "error" },
  },
  {
    files: componentCode,
    ignores: ["src/components/ui/**"],
    plugins: { tokens: tokensPlugin },
    rules: { "tokens/no-arbitrary-value": ["error", { allow: ALLOWED_ARBITRARY_VALUES }] },
  },
  {
    files: componentCode,
    ignores: ["src/components/ui/**", "**/*.stories.tsx", "**/*.test.{ts,tsx}"],
    plugins: { tokens: tokensPlugin },
    rules: { "tokens/no-link-classes": "error" },
  },

  // Script injection: nothing a job seeker types may run as code. ESLint React's preset
  // above already bans dangerouslySetInnerHTML and javascript: URLs in JSX; these close the
  // other ways to turn a string into code.
  {
    files: typeScriptFiles,
    rules: {
      "no-eval": "error",
      "no-new-func": "error",
      "no-script-url": "error",
      "@typescript-eslint/no-implied-eval": "error",
    },
  },

  // ARIA: jsx-a11y's strict config. eslint-config-next registers the plugin, so only the rules
  // are added here.
  { files: ["**/*.{jsx,tsx}"], rules: asErrors(jsxA11y.flatConfigs.strict).rules },
  // Semantic HTML: every live jsx-a11y rule that strict leaves off. The rest it leaves off
  // (accessible-emoji, label-has-for, no-onchange) are deprecated.
  {
    files: ["**/*.{jsx,tsx}"],
    rules: {
      "jsx-a11y/prefer-tag-over-role": "error",
      "jsx-a11y/no-aria-hidden-on-focusable": "error",
      "jsx-a11y/anchor-ambiguous-text": "error",
      "jsx-a11y/lang": "error",
      // strict's own options, plus td: a table cell is not a control, and any control inside one
      // is checked on its own.
      "jsx-a11y/control-has-associated-label": [
        "error",
        {
          ...jsxA11y.flatConfigs.strict.rules["jsx-a11y/control-has-associated-label"][1],
          ignoreElements: [...jsxA11y.flatConfigs.strict.rules["jsx-a11y/control-has-associated-label"][1].ignoreElements, "td"],
        },
      ],
    },
  },

  // A unit or component test never starts a process (CODING_STANDARDS.md, "Which layer a frontend
  // test goes in"). The typescript-eslint copy of the rule, so the import boundaries above, set
  // with the core rule, still hold in test files.
  {
    files: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts", "eslint-rules/**/*.test.ts", "e2e/**/*.test.mts"],
    // The repo project's tests beside their scripts (PROCESS_TESTS in vitest.config.mts).
    ignores: ["scripts/commit-lock.test.ts", "e2e/signals.test.mts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: ["node:child_process", "child_process"].map((name) => ({
            name,
            message:
              "A unit or component test doesn't start a process: a test that must run git or another tool goes in the repo project (vitest.config.mts).",
          })),
        },
      ],
    },
  },

  // Testing Library and jest-dom, in component tests only.
  { ...asErrors(testingLibrary.configs["flat/react"]), files: componentTestFiles },
  { ...asErrors(jestDom.configs["flat/recommended"]), files: componentTestFiles },

  // Prettier owns layout (npm run format): last, so it turns off every stylistic rule above that
  // could disagree with it.
  prettier,

  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Vitest's HTML coverage report.
    "coverage/**",
    // The API's installed packages: pytest-cov's coverage package ships JavaScript.
    "api/.venv/**",
    // npm run build-storybook's output.
    "storybook-static/**",
    // Claude Code worktrees: other branches' checkouts, linted in their own sessions.
    ".claude/worktrees/**",
  ]),
]);

export default eslintConfig;
