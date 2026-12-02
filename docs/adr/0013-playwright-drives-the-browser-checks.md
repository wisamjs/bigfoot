# Playwright drives the browser checks

Playwright Test drives every check that opens the app in a browser: `npm run smoke`, `npm run a11y`, `npm run capture`, and `npm run screenshots` are projects in `playwright.config.mts`, with their tests and helpers in `e2e/`. The next browser check, such as Web Vitals (BIG-21), starts there too. The story tests (`npm run test-storybook`) and `npm run snapshots` already ran on Playwright, through Vitest, and stay as they are.

Before this, the four commands drove Chrome through about 2,700 lines of our own code in `scripts/`, straight on Chrome's DevTools protocol. Most of it rebuilt what Playwright already does: waiting for an element, starting and reusing the dev server and API, a time limit, sharding across CI runners, phone emulation, and a picture of a failure. Keeping it reliable cost tickets that could have improved the app. Playwright was already installed for the story tests, so the cost was a dependency we had, not a new one.

How the checks run:

- **Servers**: Playwright's `webServer` starts this checkout's dev server and API when they aren't running, and stops them at the end, on a time-out, or on any signal. `e2e/servers.mts` keeps the one thing `webServer` can't do: when another checkout's server holds the usual port, it picks a free one, so a check never passes against someone else's code.
- **CI**: the same local servers, on the runner's Postgres, not a preview deployment, so a PR is checked before anything deploys. CI uses the runner's own Chrome (`channel: "chrome"`) rather than downloading Playwright's browsers, and the accessibility job splits its tests into two shards with Playwright's own sharding.
- **Failures**: each failed test keeps Playwright's trace and a screenshot, which CI uploads as an artifact of the job.
- **Tools**: `capture` and `screenshots` make pictures rather than check anything, but run as Playwright tests too, so they share the server start, the sign-in, and the page states with the checks. `scripts/capture.mjs` keeps its command line and passes Playwright what to capture.

The cost is Playwright's own rules: a test's fixtures are named by destructuring, test titles must be unique, and a browser check's code is ES modules (`.mts`) so it can import the `.mjs` scripts it shares with the rest of the repo.
