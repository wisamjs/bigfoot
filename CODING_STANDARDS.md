# Coding standards

Read when reviewing a PR. These are the judgement calls; anything a check can catch is in
`npm run verify`, `npm run smoke`, `npm run a11y`, or CI instead.

## Every claim about data is backed

User-facing copy that says what Bigfoot does with personal information (the Privacy Policy,
the sign-in note, any future Terms, or notice) says only what is true today. Each statement
traces to one of:

- code or config in the repo that makes it true, ideally read by the page instead of
  repeated (`SESSION_MAX_AGE_DAYS`, `HOSTING_PLANS`, `SUBPROCESSORS`);
- a provider's documented behaviour for the plan we're on, with the docs link next to the value;
- a Linear ticket that makes it true, named in the PR, and the copy says what happens until then.

A statement backed by none of these is a defect, however reasonable it sounds. So is a change
that makes an existing statement untrue, such as a new SDK, a plan change, or a removed feature,
without updating the copy and adding a `PRIVACY_CHANGES` entry.

## GLOSSARY.md describes the product as it is

A PR that changes what a screen shows or does updates every GLOSSARY.md term that describes that
screen, in the same PR. A definition that names a removed view, column, or control is a defect.

## UI works on a phone

Read [`docs/guidelines/mobile.md`](docs/guidelines/mobile.md) and
[`docs/guidelines/ux.md`](docs/guidelines/ux.md) (navigation and content). `npm run a11y` fails on touch
targets under 44×44px and on text cut off by an ellipsis. A PR that changes UI attaches
`npm run capture -- <page> --width 375` images (light and dark) for each page or state it touches.

## A date tile is the date

A date tile shows the day, so the text beside it gives only what the tile doesn't, such as the
time, the round, or the company, and never writes the date or weekday out again ("Wed, Nov 25 ·
12:00 PM" beside a Nov 25 tile reads as "12:00 PM"). A page heading with no tile may write the full date.

## Buttons follow importance

Candy's Action Hierarchy (`.claude/skills/typeui-design-system/buttons.md`) and `hierarchy.md`
beside it (what makes a control look like one) have the rules; in short: each view (a page, or a dialog
over it) has at most one brand button, for its main job, and may have none, as Home does.
Other adds, such as Add prep notes, are secondary, and sibling cards' adds look alike. Adding an
application or an interview is the app's main job, so the shell's + does it on every signed-in
page, brand and not counted: "+ Add" at the sidebar's top from 1024 px, floating below it. Cards
and page headings have no adds of their own. A group's least important action is a
CTA link, such as the next up card's "Open interview →" on a phone, rather than another button.
A card's edit is `EditButton` (`src/components/ui/edit-button/edit-button.tsx`): the icon-only tertiary pencil,
named for what it edits ("Edit details"). An action for the whole page is a labelled tertiary
button. On a phone, a card's buttons share one row, splitting it equally, at most two to a row; a
label too long for its half shortens to words from its full name, which stays its accessible name
(axe's label-content-name-mismatch); a lone button keeps its own width and its full label. A second brand button in
one view is a defect.

## A new colour reuses the palette

`src/app/globals.css` has two tiers (the colour tokens in
`.claude/skills/typeui-design-system/`): base scales, the only hex values, and roles that point at them. `src/app/globals.test.ts` fails a hex value
outside the base block, a repeated base step, an unused token, and an extension token that drifts from it. The `tokens/*`
lint rules (`eslint-rules/tokens.mjs`) fail a raw colour, an ad-hoc radius, or a shadow globals.css doesn't define, in component code. Review judges the rest:

- A change that needs a colour uses an existing role. Failing that, it points an existing or new
  role at an existing base step; a new base step needs a reason no step on its scale works.
- A new role names a job other components could share (`skeleton`, `line-danger`), never one
  component (`line-card`, `home-border`). A role that differs from another only in one
  component's shade is a defect: reuse the other role.
- A dark-mode change points the role at another base step in `@tokens dark`; it never adds a
  colour of its own.

## What a job seeker types stays text

React escapes text, so typed values are shown as `{value}` and nothing else. A link built from
typed input uses `ExternalLink` (`src/components/ui/external-link/external-link.tsx`), which drops anything
but `http` and `https` and opens with `rel="noopener noreferrer"`. Typed values never go into
`<script>`, JSON-LD, inline event handlers, or page metadata unescaped. Rich text, such as
Markdown interview notes, renders through a sanitizer (DOMPurify, or a Markdown renderer with
raw HTML off), never `dangerouslySetInnerHTML`, which lint refuses. Forms check input with
`src/lib/validation.ts`, and the Server Action checks it again with the same function.
Each display and form of typed text feeds the XSS payloads in `src/test/xss.ts` through itself in
its own test, as a `typed script (BIG-89)` block: `poisoned()` puts a payload in every field of an
application, and `expectNothingInjected()` checks none ran. A new display or form adds its block.

## Storybook shows the app as it is

Every component folder in `src/components/ui/`, `src/components/shared/`, and `src/features/*/` has its own stories, `<folder>.stories.tsx`, with no exemptions: a piece drawn only inside a larger component, and a static page part, get stories of their own too. A change to a component updates its stories in the same PR, so Storybook never shows an older app. `tests/stories.test.ts` fails a folder without its stories file, or whose stories don't import every component file in it; review judges whether the stories cover the change:

- A story's name says what it shows, and its play function checks it. A story has no description: Storybook shows each story under its name.
- A new component's stories have a story per state it has (default, empty, error, loading, long text, and hover, focus, and disabled for controls).
- A changed component gets a new story for each state it gains, and changes or removes stories for the states it changes or loses. A changed prop, label, or behaviour updates the args and play functions that use it.
- A story that saves uses the Server Action spies in `__mocks__/actions.ts`, and its play function checks the call, or the error when a story makes the action fail.
- A page's layout lives in its feature (`home-page.tsx`, `account-page.tsx`, `application-page.tsx`, `interview-page.tsx`, `journey/shared-page.tsx`), and its route in `src/app/` only loads data and renders it. Its **Pages/** stories show each state a job seeker or viewer sees, at desktop and phone width, from the fixtures and fixed today in `src/test/pages.ts`; a change to a page's states updates them.

Review sends back a PR that changes a component's behaviour or look without touching its stories.

## Which layer a frontend test goes in

Each frontend test goes in the cheapest layer that can check it.

- **Unit** (`*.test.ts`, Node): logic. Anything a function decides from its arguments: formatting, sorting, grouping, a label's wording, which date or choice to show, validation. Logic that a component makes inline moves into a plain function next to it (`local-datetime.ts`, `close-changes.ts`, `journey-text.ts`) or into `src/lib`, and the component only renders what it returns. Stub what the code reads from outside, such as the API (`fetch`), the session (`@/auth`), or `sessionStorage`, as `src/lib/api.test.ts` and `src/lib/dal.test.ts` do.
- **Component** (`*.test.tsx`, happy-dom): behaviour. What a job seeker does and what the component does back: typing, saving, errors from a Server Action, focus, what it announces.
- **Story** (`*.stories.tsx`): each look and state, as "Storybook shows the app as it is" says.
- **Repo** (`tests/`, and the few tests of a script that must start a process, in `PROCESS_TESTS` in `vitest.config.mts`; its own Vitest project, `npm run test:repo`): that a config file does what it claims, such as `eslint.config.mjs`'s boundaries, `vercel.json`'s ignored build step, or CI's steps; that the repo's layout holds, as `tests/stories.test.ts` checks; and the tooling that only processes can show, such as the commit lock held across worktrees and shutting down on Ctrl-C. It may run the real tool (git, ESLint, Node) in a temp folder. A unit test never starts a process; lint fails one that does, bar those in `PROCESS_TESTS`. Logic a script's command line wraps moves into a function its unit test calls, as `report` in `scripts/code-changed.mjs`.

New or changed logic in `src/` gets a unit test in the same PR. Review sends back a PR whose new rule is tested only through a component or a story, as it does a component change without its stories.

Unit, component, and extension tests never see today's date: `src/test/clock.ts` stops the clock at its `NOW` before each test. Expect fixed dates built from `NOW` or from a `vi.setSystemTime` of the test's own, never from `new Date()`. Time how long something takes with `performance.now()`, which keeps running.

## Which layer an API test goes in

An API test is a unit test unless only the database can decide what it checks.

- **Unit** (`api/tests`, not marked `db`): logic. Validators and model rules in `models.py`, token checks in `auth.py`, settings, monitoring, anything a function decides from its arguments. Call the function or the model directly: no `TestClient`, no database. For code that reads the database, stand in a fake pool or connection, as `test_auth.py` does. `npm run test:api:unit` runs these in about two seconds, on every commit.
- **Database** (asks for `client` or `fresh_schema`, which marks it `db`): what only Postgres decides. Constraints, ordering, deletion cascades, ownership between job seekers, limits, migrations, and that a route wires its rules up (one 422 per rule, not every case of it). `npm run test:api` and CI's `runtime` job run these.

A unit test that connects fails at once (a guard in `api/tests/conftest.py`), so one can't pass locally against `.env.local`'s database and fail in CI.

New or changed logic in `api/app` gets a unit test in the same PR. Review sends back a PR that tests a new rule only through HTTP.

## Coverage floors

Every decision path needs a test, so every test run fails below a floor. Each floor is the current
coverage minus 2 points: raise it as tests are added, never lower it.

| Tests | Floor | Set in |
|---|---|---|
| Frontend (Vitest, `npm test`), every file in `src` but stories, tests, and `src/lib/mock-data.ts` | statements 84, branches 84, functions 80, lines 85 | `thresholds` in `vitest.config.mts` |
| Frontend domain and data access alone, `src/lib` | statements 97, branches 97, functions 98, lines 97 | `"src/lib/**"` in `thresholds` in `vitest.config.mts` |
| API (pytest-cov, `npm run test:api`), line and branch coverage of `api/app` | 97% | `fail_under` in `api/pyproject.toml` |
| API unit tests alone (`npm run test:api:unit`), line and branch coverage of the logic modules: `auth`, `domain`, `models`, `monitoring`, `responses`, `settings` | 98% | `--cov-fail-under` and the `--cov` list in `test:api:unit` in `package.json`; a new logic module joins the list |

## Where code goes

| Folder | Holds |
| --- | --- |
| `src/components/ui/` | The design system: anything that would make sense in a different app. shadcn/ui primitives and components built on them, each in its own folder: `<name>/` holds `<name>.tsx`, its stories, its tests, and any helper only it uses. One `index.ts` names every public export, never `export *`, and code outside imports `@/components/ui`, nothing deeper. `"sideEffects": ["*.css"]` in `package.json` lets the bundler drop what a page doesn't use, so the editor ships only where it is used; a module of ours that must run on import goes on that list. Inside, a component imports another by alias to its file, `@/components/ui/<name>/<file>`. `npx shadcn add` writes a flat `<name>.tsx`, which moves into its folder and gets a line in `index.ts`. |
| `src/components/shared/` | Bigfoot's own components that more than one feature uses: the date tile, the interview row, the application row, the progress pill and strip, Next, the Sample badge, the Bigfoot illustrations, the avatar. They may know the domain (`lib`), and build on the design system and `hooks`, but never import a feature, a route, or a Server Action. Laid out as the design system is: a folder per component holding its file, stories, tests, and own helpers; one `index.ts` naming every public export, never `export *`, which code outside imports as `@/components/shared`, nothing deeper; inside, a component imports another by alias to its file, `@/components/shared/<name>/<file>`. |
| `src/hooks/` | Hooks that know nothing about Bigfoot. |
| `src/features/<feature>/` | Everything else in the UI, one folder per feature, with `shell` holding the frame pages sit in: the header, footer, wordmark, and theme toggle. Presentational and stateful components share the feature. Inside, every module has its own folder, as in the design system: `<name>/` holds `<name>.tsx` or `<name>.ts`, its stories, its tests, and any helper only it uses, so nothing but `index.ts` sits at the feature's root. That `index.ts` names, never with `export *`, only what routes and other features use; code outside the feature imports `@/features/<feature>`, nothing deeper. Inside, a module imports another by alias to its file, `@/features/<feature>/<name>/<file>`, never through its own `index.ts` and never by relative path. |
| `src/lib/` | Domain and server code: types, allowed values and their labels, data access. No colours or components. `format.ts` writes every date, time, and count the UI shows, in one locale; `calendar.ts` lays out months. Those two hold no domain, so `ui/` may use them too. `when-text.ts` says when an interview is, for every feature that lists them, and `routes.ts` builds every signed-in page's address, for Server Actions and components alike: a feature's `index.ts` loads every module it names, so plain code that a Server Action or more than one feature needs lives here, never behind one. |
| `src/app/` | Routes: thin files that put features together. |
| `src/test/` | Fixtures and stand-ins shared by tests and stories. Production code never imports them. |
| `src/*.ts` | Next.js's root files, such as `auth.ts`, `proxy.ts`, and `instrumentation.ts`. |
| `scripts/` | The repo's scripts, each beside its own test. A test here tests a file in `scripts/`. |
| `tests/config/` | Tests of the repo's config rather than of its code: that `eslint.config.mjs`'s import boundaries and lint rules hold, that CI runs every step of `npm run verify`, `vercel.json`'s ignored build step, and `cspell.json`'s word order. A new test of a config file goes here. |

The folders themselves, and which features may import which, are the `boundaries` settings in `eslint.config.mjs`.

Every import in `src/` goes by alias, `@/<folder>/<file>`, never by relative path (`./calendar`), tests, mocks, and routes' sibling files included; `no-restricted-imports` in `eslint.config.mjs` fails a relative one.

Stories (`<name>.stories.tsx`) sit beside the component they show, under the same import rules. Storybook's stand-ins for Server Actions sit in `__mocks__/actions.ts` beside each `actions.ts`, and component tests get them too (`src/test/setup.ts`), since a feature's `index.ts` loads every module it names. A test that checks what an action is sent mocks it in its own file.

A "dumb" component is one in `ui/`: it can't reach the domain, a server action, or a feature, so
it can be reused anywhere. Who may import whom, including the few links between features, lives
in `eslint.config.mjs` ("Architecture"); `tests/config/boundaries.test.ts` checks it still bites.

### Reuse first

Where a component goes:

1. **`ui/`** if it would make sense in a different app: a button, a date picker, a password field.
2. **`shared/`** if it is Bigfoot's own and a second feature needs it: the date tile, the progress pill.
3. **Its feature** otherwise.

When a second feature needs a feature's component, the component moves down to `shared/` (or
`ui/`). It doesn't get a new link between features: each link left in `eslint.config.mjs` says
why its piece hasn't moved yet.

Before building a component, look in `ui/` and `shared/` for one that does the job, or nearly
does. A second copy of markup, such as a date tile, a card's header, a link's classes, or a form's
error line, means extending the component that already exists with a prop or a variant, not
pasting it. Two similar components need a specific reason, such as one that would need so many
options it stops being useful, and the newer one's doc comment gives it. Review treats a copy as a
defect, not a nit.

### A new UI need starts in the design system

Outside `src/components/ui/`, UI is built from the design system's components and tokens. A need
none of them meets starts as a design-system component, or a variant of one, with a story; then
the feature uses it. Lint holds feature code, shared components, and routes to it:

- No raw `<button>`, `<input>`, `<select>`, `<textarea>`, `<dialog>`, or `<table>`: `Button` (its `link`
  variant for a text link, `row` for a menu row), `Input`, `PasswordInput`, `Select`, `Textarea`, `Modal`,
  `Table`, and the rest. A hidden `<input>` has no look, so it is the one let through.
- No link classes (`underline`, `underline-offset-*`, `hover:no-underline`): `<Button asChild>` around
  the `<Link>` or `<a>`, with `variant="link"` for a CTA link, `inline` for a link in a sentence, or
  `muted` for a footer's or banner's link. `tokens/no-link-classes` checks this; a story or test may assert
  the classes a variant draws.
- No `card` class: `Card`, with `asChild` to make a `<section>` or `<li>` the card, and `CardHeader`,
  `CardTitle`, and `CardAction` for a heading row with controls.
- No arbitrary value such as `p-[13px]` or `w-[240px]`: the spacing scale (`w-60` is 240px) and the
  tokens (`tokens/no-arbitrary-value`). A value none fits, such as a page's grid tracks, goes in the rule's allow list in
  `eslint.config.mjs` with why. A variant with a bracket, such as `aria-[current=page]:`, isn't a value.

### Where a check goes

A new automated check goes in the first of these that can hold it:

1. A setting in a tool the repo already runs: `eslint.config.mjs`, Ruff in `api/pyproject.toml`,
   `cspell.json`, `tsconfig.json`, or a Vitest config.
2. A maintained plugin for one of those tools.
3. A rule in `eslint-rules/`, for a pattern in code ESLint reads.
4. A Vitest test, for a fact about the repo's files or config.
5. A Playwright test in `e2e/`, for one that needs the running app in a browser, as `npm run smoke`
   and `npm run a11y` do ([ADR 0013](docs/adr/0013-playwright-drives-the-browser-checks.md)).
6. A script in `scripts/`, and the PR says why none of the above can hold it.

A check that changes an existing script extends that script rather than starting a new one. Review
judges whether the PR's reason holds.

## Where docs go

Each doc has one reader. A PR's docs go in the one whose reader needs them, and the README is rarely it.

| Doc | Reader | Holds |
| --- | --- | --- |
| `README.md` | A visitor, a job seeker with a script, someone running Bigfoot for the first time | What Bigfoot is, the API from a terminal, the tech stack, running it locally, links to the rest |
| `docs/contributing.md` | A contributor | Checks, CI, test data, the local API docs, pictures. Says when to reach for a script, not what `package.json` already says |
| `docs/runbooks/` | Whoever operates production | Databases, deployments, restores |
| `docs/adr/` | Someone asking why | One decision each |
| `GLOSSARY.md` | Everyone | The product's terms |
| `AGENTS.md` | Every agent, every turn | Pointers and rules an agent would get wrong otherwise. Grows only when nothing above can hold it |

## Comments

A comment holds the reason the code can't show: a constraint, a workaround, an invariant, a quirk in a library or browser, or a value copied from another system, naming the file it mirrors. One to three lines. It names a piece of UI by what it is, such as "the empty state's heading", never by the copy it shows, which the code already holds. When a change leaves a comment stale, delete it, unless it still holds such a reason.

Lint checks a comment's form ("Lint rule groups"); review judges whether it holds a reason.

## Lint rule groups

`npm run lint` (`eslint.config.mjs`) fails on any warning. It runs in pre-commit (inside
`npm run verify`) and once in CI, in the `fast-checks` job. Every shared config below is raised to errors.
`tests/config/lint-rules.test.ts` snapshots the rules that are on: a change to its snapshot is a
change to this table, so the table must say the same.

| Group | Files | Guards against |
| --- | --- | --- |
| `eslint-config-next` (core-web-vitals, TypeScript) | all | Next.js pitfalls (`<img>`, `<a>` for routes, sync scripts) and TypeScript mistakes. |
| `react-hooks` | all | Hooks called conditionally, and effects missing a dependency (`exhaustive-deps` is an error). |
| ESLint React `recommended-type-checked` | `src/**/*.{ts,tsx}` | React misuse: leaked `0` or `""` from `&&`, impure renders, setState in an effect, components defined inside components, unstable keys, refs not named `…Ref`, misused DOM props. Its two `disable-conflict-…` presets turn off the `eslint-plugin-react` and `react-hooks` rules it copies, so nothing is reported twice; `react-hooks` keeps `rules-of-hooks` and `exhaustive-deps`. |
| Performance (ESLint React, core, `eslint-plugin-unicorn`) | `src/**/*.{ts,tsx}` | The `vercel-react-best-practices` rules a linter can check: default props and context values rebuilt on every render (`rerender-memo-with-default-value`), `await` in a loop (`async-parallel`), `export *` barrels (`bundle-barrel-imports`), `.sort()` mutating in place (`js-tosorted-immutable`), `.filter()` where `.find()` or `.some()` stops early (`js-early-exit`), `.map().flat()` (`js-flatmap-filter`), and `Array#includes` on a fixed list (`js-set-map-lookups`). The rest of the skill is for review. |
| Script injection (ESLint React, core, typescript-eslint) | `src/**/*.{ts,tsx}` | Text a job seeker typed running as code: `dangerouslySetInnerHTML` and `javascript:` URLs in JSX (from ESLint React's preset), `eval`, `new Function`, `javascript:` strings, and string timers (`no-implied-eval`). |
| `jsx-a11y` `strict`, plus every live rule it leaves off | `**/*.{jsx,tsx}` | Semantic HTML and ARIA mistakes: a `role` where a native element exists (`prefer-tag-over-role`: `<fieldset>`, `<section>`, `<output>`), controls with no label, focusable elements hidden with `aria-hidden`, vague link text, missing labels and alt text, invalid roles, click handlers on non-interactive elements, `autoFocus`, `tabIndex` on non-interactive elements. Heading order and landmarks are runtime checks in `npm run a11y`. |
| `eslint-plugin-boundaries` (`dependencies`, `no-unknown-files`) | `src/**/*.{ts,tsx}` | Imports that cross the layers in "Where code goes": the design system reaching into a feature, the domain, `auth.ts`, or a server action; `lib` importing UI; a feature importing a feature the config doesn't link it to, or a route; production code importing test fixtures. Anything not allowed is an error, and a file in a folder no rule covers is an error too. |
| `complexity` (ESLint core) and Ruff `C90` (mccabe), maximum 10 | all, including tests and scripts; `api/` and `scripts/*.py` for Ruff | A function with more than 10 independent paths through it (each `if`, loop, `case`, `&&`, `||`, `?:`, and `catch` adds one). Every path needs a test, and a function with many has more bugs and is slower to change. Split it into smaller functions, or into components in React. |
| `@eslint-community/eslint-comments` `recommended`, plus `require-description`, and unused disables reported | all | An `eslint-disable` with no rule named, no reason after `--`, or nothing left to silence. A disable at the top of a file covers the whole file on purpose, so it needs no `eslint-enable`. |
| Comments (`comments/no-ticket`, `no-quoted-copy`, `max-lines`, and `no-story-description` from `eslint-rules/comments.mjs`, `no-warning-comments`), `scripts/check-comments.py`, and Ruff `ERA` and `FIX` | all ESLint lints, and `*.stories.tsx` for `no-story-description`; Python, CSS, SQL, shell, YAML, and TOML for the script, in `npm run lint:api`, with the line cap on Python, CSS, SQL, and shell; `supabase/migrations/` aside | A comment citing a ticket (`BIG-` and digits), which `git blame` and the PR already hold; TODO, FIXME, XXX, or HACK; quoted UI copy (text in curly double quotes, or in straight double quotes opening on a capital then a lower-case letter, bar a doc section cited after `.md`), which the code holds and which goes stale with every copy change; a comment block over three lines of text, where consecutive line comments are one block and a block comment's opening and closing lines don't count; and a comment directly above a story's `export`, which Storybook would show as its description. `npm run lint -- --fix` deletes a story's description. A quote that isn't UI copy, such as a library's date format, keeps an `eslint-disable-next-line` with its reason. `npm run lint -- --fix` drops a `(BIG-n)` parenthetical and a `BIG-n:` prefix; anything else is fixed by hand. Directives (`eslint-*`, `@ts-*`, `@vitest-environment`, `prettier-ignore`, `# noqa`, `# type:`, shebangs) are never checked, and a migration's comments stay as they were when it ran. `comment-rules.json` holds the settings both read. Ruff's `ERA` also refuses commented-out code. |
| Testing Library (React) and jest-dom | `**/*.test.tsx` | Tests that reach into the DOM instead of querying as a user would, misnamed render results, and assertions with a clearer jest-dom matcher. |
| No process in a test (`@typescript-eslint/no-restricted-imports`) | `src/**/*.test.{ts,tsx}`, `scripts/**/*.test.ts`, `eslint-rules/**/*.test.ts`, `e2e/**/*.test.mts`, `PROCESS_TESTS` in `vitest.config.mts` aside | A unit or component test importing `child_process` to run git or another tool, which makes it slow and lets the runner's copy of the tool fail a PR that never touched it (PR #270). That test goes in the repo project ("Which layer a frontend test goes in"). typescript-eslint's copy of the rule, so the import boundaries, set with the core `no-restricted-imports`, still hold in test files. |
| Stories at a fixed now (`no-restricted-syntax`) | `**/*.stories.tsx` | A story dated from the real clock (`new Date()` with no arguments, `Date.now()`), which drifts with the day it runs: the interview calendar's story failed on the last two days of every month (BIG-261). Date stories from `NOW` or `on()` in `src/test/pages.ts`; every story runs at `NOW` (`parameters.now` in `.storybook/preview.tsx`). |
| The design system's components (`no-restricted-syntax`) | `src/{components/shared,features,app}/**/*.tsx`, tests aside | A raw `<button>`, `<input>` (bar `type="hidden"`), `<select>`, `<textarea>`, `<dialog>`, or `<table>`, or the `card` class, where the design system has a component for it ("A new UI need starts in the design system"). A test may render a bare element to probe a helper. |
| Design tokens (`tokens/no-raw-colour`, `no-ad-hoc-radius`, `brand-shadows`, `no-arbitrary-value`, and `no-link-classes` from `eslint-rules/tokens.mjs`) | `src/{components,features,hooks,app}/**/*.{ts,tsx,js,jsx}`; outside `src/components/ui/` for `no-arbitrary-value` and `no-link-classes`, and stories and tests aside for `no-link-classes`; `src/app/globals.test.ts` aside for the first three | In every string, template literal, and JSX text: a raw hex, `rgb()`, or bracketed colour; a bracketed radius; a shadow `globals.css` doesn't define, such as Tailwind's grey `shadow-sm`; an arbitrary value (`p-[13px]`, `text-[13px]`, `max-w-[42rem]`) that isn't in the allow list in `eslint.config.mjs`; and a link's `underline` classes ("A new UI need starts in the design system"). Each message names the token, type style, width, or Button variant to use; the type styles, widths, and shadows come from `globals.css`, read as ESLint loads. |
| `eslint-config-prettier` | all | Last in the config: turns off any rule above that could disagree with Prettier's layout (`npm run format`). |

An inline `eslint-disable` names its rule and gives a reason after `--`, and one that silences nothing is an error: the `eslint-comments` group checks both. Review judges whether the reason holds.
