# Contributing

How to work on Bigfoot once it [runs locally](../README.md#run-it-locally). Every command is a script in [`package.json`](../package.json); this page says when to reach for each and what it doesn't say itself.

## Checks

- **`npm run format`** formats the frontend's TypeScript, scripts and CSS with Prettier, sorting Tailwind classes; `npm run format:check`, in `verify` and CI, fails on a file it would change. Run it rather than `npx prettier` with other options: `.prettierrc.json` holds the repo's style (140 columns). The one-time pass that formatted everything is in `.git-blame-ignore-revs`; run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once so `git blame` skips it.
- **`npm run verify`** runs the checks that need no server, cheapest first: spelling (Canadian English), no file tracked inside `node_modules`, formatting, Python lint and format, comments (no ticket numbers or TODOs, in the files ESLint doesn't lint), the API unit tests, the OpenAPI schema, types, lint (the design-token rules among them), `npm run test:repo` (the tests of the repo's config, layout, and tooling, in `tests/` and `PROCESS_TESTS` in `vitest.config.mts`, every component folder's stories among them, some running git, ESLint, or Node for real), `npm test` (the unit and component tests, with the Chrome extension's tests and the palette in `globals.css` among them), then every story rendered in Chrome. The pre-commit hook ([`scripts/pre-commit.mjs`](../scripts/pre-commit.mjs)) runs the same checks, so a commit that lands has passed. It first fixes the staged files with ESLint's `--fix`, Prettier, and Ruff's formatter, and stages the fixes; a file with unstaged changes as well is left alone and reported. Spelling, formatting, lint, Python lint, and comments look at the staged files only. Every check runs, even after one fails, and writes all it printed to `.precommit-logs/<check>.log`, ending with one `file:line: message` line per error. The hook prints `pre-commit: ok (<seconds>s)` when all pass; otherwise, per failing check, its error count, first two errors, and log. It also writes `.precommit-logs/summary.log`: a line per check that ran, with how long it took and its peak memory, which counts every process the check started (Vitest's workers, Chrome, and what `npm` and `uv` start), and a last line with the commit's total. The unit tests and the story tests, which take gigabytes each, run one after the other while the cheaper checks run beside them, and Vitest runs at most 6 workers and the story tests at most 4 Chrome tabs, so a commit stays under 8 GB. Only one checkout at a time runs those two: a commit in another worktree prints `pre-commit: waiting for the commit in <worktree> to finish its tests` and waits for the lock, `.git/bigfoot-precommit.lock`, which every worktree shares ([`scripts/commit-lock.mjs`](../scripts/commit-lock.mjs)). A lock left by a commit that crashed or was killed is taken over, as its process is gone. CI takes no lock. A commit runs only the checks for what it touches, by the same rule as CI's jobs (below). A merge commit runs them too ([`.githooks/pre-merge-commit`](../.githooks/pre-merge-commit)), on the files the merge brings in, so `git merge origin/main` stops, staged, when a check fails: fix it and `git commit`, or `git merge --abort`. Every commit, and CI, also fail when git tracks a file inside any `node_modules` folder ([`scripts/check-node-modules.mjs`](../scripts/check-node-modules.mjs)).
- **`npm run smoke`** loads every page in [`scripts/pages.mjs`](../scripts/pages.mjs), signed in and out, and fails on any server error, including ones logged only to `.next/dev/logs/next-development.log`, which build and lint miss. **`npm run a11y`** runs axe-core (WCAG 2.2 AA) on the same pages and their `states`, such as open dialogs, light and dark, and checks reflow at 320 px, the skip link, the phone rules at 375 px with touch, each dialog's keyboard focus and Escape, and that the header's links open each page at its top, once nothing on the page is moving (a notice animating in can cover a link). Both are [Playwright Test](https://playwright.dev/docs/intro) projects in [`playwright.config.mts`](../playwright.config.mts), with their tests in [`e2e/`](../e2e) ([ADR 0013](adr/0013-playwright-drives-the-browser-checks.md)), so Playwright's options work after `--`: `npm run a11y -- --grep /account` runs only the tests whose title names `/account`, and `--headed` shows the browser. Both match a page's expected text ignoring case, as `npm run capture` does, so a label in an uppercase style matches. Both reuse this checkout's running dev server and API, or start their own on free ports when another checkout holds the usual ones. `A11Y_SHARD=1/2 npm run a11y` runs one of CI's two shards. Their browser steps wait for what they need, such as a dialog closing or focus moving, rather than a fixed time, and fail when it takes over 5 seconds. Each run stops itself after 5 minutes, counted from the start, including starting the servers (`CHECK_TIME_LIMIT_MS` changes the limit). It says so, fails, and stops every server and browser it started, as it does on Ctrl-C, `kill`, or a closed terminal. A failed test keeps its Playwright trace and screenshot in `.next/playwright/`; `npx playwright show-trace <its trace.zip>` steps through it, and CI uploads the folder as an artifact of the job that failed. At the start, and again under a failure, each prints an `Also running: a11y in .claude/worktrees/big-305 (since 20:26)` line for every other checkout running smoke, a11y, capture, or screenshots. Those runs compete for the machine, which can make a check fail that passes alone, so let them finish before you debug a failure.
- **`npm run worktree:setup`** readies a fresh git worktree: `npm ci`, Chromium for the story tests, `.env.local` from the main checkout, and git's larger push buffer. Run it again after a merge that changes `package.json`.
- **`npm run pr-check`** runs CI's PR naming check and the behind-`main` check before you open or edit a PR.
- **The `preview` label** on a PR deploys a full Vercel Preview of each push, with its own data and Google sign-in; remove it to stop (`docs/runbooks/vercel.md`).
- **`npm run test:api`** runs every API test, the database ones too, in a throwaway schema (`bigfoot_test_big<n>` on a ticket branch). To use a local Postgres like CI's instead of Supabase:

  ```bash
  docker run --rm -d -p 5432:5432 -e POSTGRES_PASSWORD=postgres postgres:17
  DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres npm run test:api
  ```

- **`npm run build`** shares `.next/` with `next dev`: stop the dev server first.

Coverage floors live in [`vitest.config.mts`](../vitest.config.mts) and the `test:api:unit` script.

## CI

[`ci.yml`](../.github/workflows/ci.yml) runs the same checks as parallel jobs behind one required check, `ci-passed`. Its database is a Postgres 17 container, so it needs no secret. When it fails, `npm run ci-failures` prints each failed job's failed tests, each with its first error line, then its log tail with DOM dumps cut short. It works while the run is still going: each failed job prints as soon as that job ends, and the jobs still running are named. CI starts its servers cold, so when smoke or a11y is slow or flaky locally, read the CI run (`gh run list`) too. A PR runs only the jobs for what it changes, docs, the app, or the Chrome extension, and every PR but a docs-only one waits for the owner's approval (the `review-gate` job). [`scripts/code-changed.mjs`](../scripts/code-changed.mjs) is the one definition of which is which, and the pre-commit hook uses it too.

## The Chrome extension

[`extension/`](../extension) is the Chrome extension: plain JavaScript that Chrome loads without a build, with its tests beside its code. The root's Vitest (`npm run test:extension` for its tests and `src/app/globals.test.ts`, which checks its copy of the tokens), ESLint, Prettier, and cspell cover it; TypeScript doesn't. A change only there deploys nothing ([Vercel runbook](runbooks/vercel.md#commits-that-change-only-the-chrome-extension)). Its [`README.md`](../extension/README.md) says the rest.

## The API

- After changing the API, run `npm run openapi` and commit [`api/openapi.json`](../api/openapi.json). If you forget, the pre-commit hook rewrites it and stops the commit until you `git add` it.
- With `API_DOCS="true"` in `.env.local`, the API serves Swagger UI at [localhost:8000/docs](http://localhost:8000/docs). Click **Authorize** and paste an access token from your local Account page, or a web token for the test job seeker from `node scripts/dev-api-token.mjs` (valid for an hour; it also reaches the Account routes, which access tokens can't).
- Both servers check their environment variables at startup and name every missing one: [`src/lib/env.ts`](../src/lib/env.ts) and [`api/app/settings.py`](../api/app/settings.py), kept in step with `.env.example` by a test.

## Skip Google sign-in

You need only `AUTH_SECRET`, the database and the API. `node scripts/dev-session.mjs` prints a session cookie for a test user: in your browser's developer tools, add it as `authjs.session-token` for `localhost`, then open [localhost:3300/home](http://localhost:3300/home).

The test user starts with an empty Home. `node scripts/dev-applications.mjs add` gives them a fuller one, and `remove` empties it again.

## Pictures

- **`npm run storybook`** shows every component and page story, and the design tokens.
- **`npm run snapshots`** saves every Pages story, in each state, desktop and phone, dark and light, to `docs/snapshots/`, which is git-ignored: the pictures stay on this machine. Every commit retakes the ones that changed.
- **`npm run screenshots`** retakes the README screenshots, starting this checkout's dev server and API when they aren't running, as smoke does.

## Troubleshooting

- **A Tailwind class has no effect in dev**, also after edits made outside the editor (say with `sed`): restart with `rm -rf .next/dev && npm run dev` before debugging. `npm run build` output is the authoritative CSS.
- **The local API answers `429 Too Many Requests`**: a script or test loop went over a rate limit (`api/app/rate_limits.py`). Wait for the minute in `Retry-After` to end, or empty the counts with `delete from rate_limit_counts` in your local database.
- **A push fails with `RPC failed; HTTP 400`**: a branch with screenshots outgrew git's push buffer. `npm run worktree:setup` raises it; `git config http.postBuffer 524288000` does it alone.

## Coding agents

Rules for agents are in [`AGENTS.md`](../AGENTS.md). Optionally, install Vercel's React rules for your user, not the repo:

```bash
npx skills add vercel-labs/agent-skills -s vercel-react-best-practices -g
```

Where it disagrees with the Next.js docs in `node_modules/next/dist/docs/`, follow the docs. Skip its SWR, `better-all`, and LRU cache rules: Bigfoot uses none of them and caches with `"use cache"`.
