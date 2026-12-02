// npm run capture's pictures: the page scripts/capture.mjs picked, in each theme it asked for. Each
// theme is a test of its own, with fresh cookies, so a viewer cookie the light run's state set (a
// passcode entered on /journey/[id]) can't change what the dark run opens.
import { join, resolve } from "node:path";
import { pagePath } from "../scripts/page-path.mjs";
import { loadedText } from "../scripts/pages.mjs";
import { enterState, openPage, PAGES, signIn, test } from "./browser.mts";

type Options = { page: number; state?: string; width: number; themes: ("light" | "dark")[]; selector?: string; out: string; slug: string };

function captureTests({ page: index, state: name, width, themes, selector, out, slug }: Options) {
  const entry = PAGES[index];
  const state = entry.states?.find((s) => s.name === name);
  // Images are at 2× scale: a 375px-wide page is 750 pixels wide.
  test.use({ viewport: { width, height: 900 }, deviceScaleFactor: 2 });

  for (const theme of themes) {
    test.describe(theme, () => {
      test.use({ colorScheme: theme });
      test(`${slug}-${theme}`, async ({ page, context, jobSeekers }) => {
        // Signed in, its own job seeker holding scripts/dev-applications.mjs's applications, or none for an empty state.
        const jobSeeker = !entry.signedIn ? null : state?.applications === "none" ? jobSeekers.empty : jobSeekers.full;
        await signIn(context, jobSeeker);
        await openPage(page, await pagePath(entry, jobSeeker ?? undefined), loadedText(entry, state));
        if (state) await enterState(page, state);
        const path = resolve(join(out, `${slug}-${theme}.png`));
        if (!selector) await page.screenshot({ path, fullPage: true });
        else if (await page.locator(selector).count()) await page.locator(selector).first().screenshot({ path });
        else throw new Error(`Nothing matches --selector ${selector}`);
        console.log(path);
      });
    });
  }
}

// scripts/capture.mjs says what to capture; run without it, there's nothing to.
if (process.env.CAPTURE_OPTIONS) captureTests(JSON.parse(process.env.CAPTURE_OPTIONS));
