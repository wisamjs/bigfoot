// npm run screenshots: retakes the README's screenshots in docs/screenshots/. Home signs in as its
// own job seeker, filled with scripts/dev-applications.mjs, so the dev-session test user's
// applications are never touched.
import { openPage, PAGES, signIn, test } from "./browser.mts";

test.use({ viewport: { width: 1440, height: 990 }, deviceScaleFactor: 2, colorScheme: "light", reducedMotion: "reduce" });

/** The text scripts/pages.mjs expects on `path`, so a screenshot is never of an error page. */
function expected(path: string, signedIn: boolean) {
  return PAGES.find((p) => p.path === path && p.signedIn === signedIn)!.expect!;
}

test("docs/screenshots/landing.png", async ({ page }) => {
  await openPage(page, "/", expected("/", false));
  await page.screenshot({ path: "docs/screenshots/landing.png" });
  console.log("Wrote docs/screenshots/landing.png");
});

test("docs/screenshots/home.png", async ({ page, context, jobSeekers }) => {
  await signIn(context, jobSeekers.full);
  await openPage(page, "/home", expected("/home", true));
  await page.screenshot({ path: "docs/screenshots/home.png", fullPage: true });
  console.log("Wrote docs/screenshots/home.png");
});
