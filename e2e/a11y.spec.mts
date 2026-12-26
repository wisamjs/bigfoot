// npm run a11y: axe-core's WCAG 2.2 A and AA rules on every page in scripts/pages.mjs and its
// states, in both colour schemes, plus reflow at 320px, the skip link, the phone rules, dialog
// keyboard use, and the header's links. `A11Y_SHARD=1/3` runs one of CI's three shards.
import type { BrowserContext, Page } from "@playwright/test";
import { needsData, pagePath } from "../scripts/page-path.mjs";
import { loadedText } from "../scripts/pages.mjs";
import { createTestSession, SESSION_COOKIE } from "../scripts/dev-session.mjs";
import {
  axeProblems,
  dialogKeyboardProblems,
  navigationScrollProblems,
  phoneProblems,
  reflowProblems,
  skipLinkProblems,
} from "./a11y-checks.mts";
import {
  enterState,
  expect,
  openPage,
  PAGES,
  pageTitle,
  servers,
  signIn,
  stillPage,
  test as browserTest,
  type PageEntry,
  type State,
} from "./browser.mts";

const PHONE = { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const REFLOW = { width: 320, height: 640 };
const SCHEMES = ["light", "dark"] as const;
const rendered = PAGES.filter((page) => !page.redirect);

/**
 * Compiles every route first, once per worker, as each CI shard starts its dev server cold and a
 * state can open a page another shard checks: a first compile inside a state's wait made it time out.
 */
const test = browserTest.extend<object, { compiled: void }>({
  compiled: [
    async ({}, run) => {
      const cookie = `${SESSION_COOKIE}=${await createTestSession()}`;
      const routes = rendered.filter((page) => !needsData(page));
      await Promise.all(
        routes.map(async (page) => {
          const headers: Record<string, string> = page.signedIn ? { cookie } : {};
          await fetch(`${servers().base}${await pagePath(page)}`, { headers, signal: AbortSignal.timeout(60_000) })
            .then((response) => response.text())
            .catch(() => {});
        }),
      );
      await run();
    },
    { scope: "worker", auto: true },
  ],
});

type Open = { page: Page; context: BrowserContext; jobSeekers: { full: string; empty: string } };

/**
 * Opens `entry` fresh, signed in as whoever it needs: a state's job seeker holds this worker's
 * applications, or none for an empty state; a page that needs data holds them; any other signed-in
 * page is the dev-session test user's.
 */
async function open({ page, context, jobSeekers }: Open, entry: PageEntry, state?: State) {
  const holder = state?.applications === "none" ? jobSeekers.empty : jobSeekers.full;
  const jobSeeker = !entry.signedIn ? null : state || needsData(entry) ? holder : undefined;
  await signIn(context, jobSeeker);
  await openPage(page, await pagePath(entry, jobSeeker ?? undefined), loadedText(entry, state));
  if (state) await enterState(page, state);
}

/**
 * axe-core's problems in each colour scheme, on the page as it is: the page follows the system's
 * scheme live, so one load serves both. Each waits for <html> to take the scheme and any fade to end.
 */
async function axeInEachScheme(page: Page) {
  for (const scheme of SCHEMES) {
    await page.emulateMedia({ colorScheme: scheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
    await stillPage(page);
    expect.soft(await axeProblems(page), scheme).toEqual([]);
  }
}

// Each page's tests and its states' sit together, as the shards split them in this order: grouped by
// kind, one shard got every state. Layout, keyboard, and hit areas don't depend on the colour scheme, so they run
// in light only.
for (const entry of rendered) {
  test.describe("light and dark", () => {
    test(`${pageTitle(entry)}`, async ({ page, context, jobSeekers }) => {
      await open({ page, context, jobSeekers }, entry);
      await axeInEachScheme(page);
    });
  });

  test.describe(`at ${REFLOW.width}px`, () => {
    test.use({ viewport: REFLOW });
    test(`${pageTitle(entry)}`, async ({ page, context, jobSeekers }) => {
      await open({ page, context, jobSeekers }, entry);
      expect.soft(await reflowProblems(page), "reflow").toEqual([]);
      expect.soft(await skipLinkProblems(page), "skip link").toEqual([]);
    });
  });

  test.describe("on a phone", () => {
    test.use(PHONE);
    test(`${pageTitle(entry)}`, async ({ page, context, jobSeekers }) => {
      await open({ page, context, jobSeekers }, entry);
      expect(await phoneProblems(page)).toEqual([]);
    });
  });

  for (const state of entry.states ?? []) {
    test.describe("light and dark", () => {
      test(`${entry.path} ${state.name}`, async ({ page, context, jobSeekers }) => {
        await open({ page, context, jobSeekers }, entry, state);
        await axeInEachScheme(page);
        // Last, as it closes the dialog.
        expect.soft(await dialogKeyboardProblems(page), "keyboard").toEqual([]);
      });
    });

    test.describe("on a phone", () => {
      test.use(PHONE);
      test(`${entry.path} ${state.name}`, async ({ page, context, jobSeekers }) => {
        await open({ page, context, jobSeekers }, entry, state);
        expect(await phoneProblems(page)).toEqual([]);
      });
    });
  }
}

/**
 * Follows the header's links, applications and back, Account and back, from pages scrolled to their
 * foot, so the second visit to Home is to a page Next.js kept: on a phone and at 320px by the
 * header's three-line menu, on a laptop by the sidebar and its account menu.
 */
test.describe("header links open each page at its top", () => {
  const widths = [
    ["on a phone", PHONE],
    [`at ${REFLOW.width}px`, { ...PHONE, viewport: REFLOW }],
    ["on a laptop", {}],
  ] as const;
  for (const [where, emulate] of widths) {
    test.describe(where, () => {
      test.use(emulate);
      test("Applications, Home, Account, Home", async ({ page, context, jobSeekers }) => {
        await signIn(context, jobSeekers.full);
        await openPage(page, "/home", "View all");
        expect(await navigationScrollProblems(page, ["Applications", "Home", "Account", "Home"])).toEqual([]);
      });
    });
  }
});
