// What the browser checks share: the test with its fixtures, signing in, opening a page from
// scripts/pages.mjs once it shows its text and holds still, and entering one of its states.
import { expect, test as base, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { call, withNoApplications, withTestApplications } from "../scripts/dev-applications.mjs";
import { createTestSession, SESSION_COOKIE } from "../scripts/dev-session.mjs";
import { PAGES as PAGE_LIST } from "../scripts/pages.mjs";

export type ClickStep = { click: string; text?: string; position?: { x: number; y: number } };
export type FillStep = { fill: string; value: string };
export type State = { name: string; steps: (ClickStep | FillStep)[]; expect: string; applications?: "none" };
export type PageEntry = {
  path: string;
  signedIn: boolean;
  expect?: string;
  loaded?: string;
  redirect?: string | boolean;
  query?: string;
  params?: Record<string, string>;
  application?: string;
  interview?: string;
  posting?: string;
  shareLink?: string;
  holdsApplications?: boolean;
  states?: State[];
};

export const PAGES = PAGE_LIST as PageEntry[];
export const DEV_LOG = ".next/dev/logs/next-development.log";
// How long a key press or a typed value gets to take effect: a dialog closing, focus moving, React
// taking the value. Generous for a machine busy with another checkout's checks.
export const REACTION_TIMEOUT_MS = 5_000;
// Long enough for `next dev` to compile a page on first request, which a cold server (CI) does.
const PAGE_TEXT_TIMEOUT_MS = 15_000;

/** The job seekers a worker signs in as, its own so workers never share data: one holding scripts/dev-applications.mjs's applications, one holding none. */
type JobSeekers = { full: string; empty: string };

export const test = base.extend<object, { jobSeekers: JobSeekers }>({
  // A page holding unsaved changes asks before going once a real key press has given it user
  // activation. Leaving is what the checks want, and an unanswered prompt stops every later navigation.
  page: async ({ page }, run) => {
    page.on("dialog", (dialog) => dialog.accept());
    await run(page);
  },
  jobSeekers: [
    async ({}, run, { project, workerIndex }) => {
      // New each run, as a dev server keeps a job seeker's applications read for minutes, and new for
      // a worker that replaces a failed one, so it never seeds while the old one empties.
      const id = `${project.name}-${process.env.BROWSER_CHECK_RUN}-${workerIndex}`;
      const jobSeekers = { full: `${id}-full`, empty: `${id}-empty` };
      try {
        await withNoApplications(jobSeekers.empty, () => withTestApplications(jobSeekers.full, () => run(jobSeekers)));
      } finally {
        for (const jobSeeker of Object.values(jobSeekers)) await call(jobSeeker, "DELETE", "/me");
      }
    },
    { scope: "worker" },
  ],
});
export { expect };

/**
 * A page entry's name in a test's title: its path, what fills its segments, and whether signed in,
 * such as `/applications/[id] Datadog (signed in)`.
 */
export function pageTitle(page: PageEntry) {
  const what = [page.application ?? page.posting ?? page.shareLink ?? Object.values(page.params ?? {}).join(" "), page.interview];
  const path = page.query ? `${page.path}?${page.query}` : page.path;
  return [path, ...what.filter(Boolean), `(${page.signedIn ? "signed in" : "signed out"})`].join(" ");
}

/** Whether a page's `text` shows `expected`, ignoring case: an uppercase style reads differently in the browser. */
export function showsText(text: string | undefined, expected: string) {
  return (text ?? "").toLowerCase().includes(expected.toLowerCase());
}

/** The dev server and API this run uses, which playwright.config.mts chose. */
export function servers(): { base: string; apiBase: string } {
  return JSON.parse(process.env.BROWSER_CHECK_SERVERS ?? "{}");
}

/** Leaves `context` signed in as `jobSeekerId` (the dev-session test user when undefined), or signed out when null. */
export async function signIn(context: BrowserContext, jobSeekerId: string | null | undefined) {
  await context.clearCookies();
  if (jobSeekerId === null) return;
  await context.addCookies([{ name: SESSION_COOKIE, value: await createTestSession(jobSeekerId), url: servers().base }]);
}

/** Waits until the page shows `expected`, so an error page is never checked or captured. */
async function expectText(page: Page, expected: string, where: string) {
  await expect(page.locator("body"), `${where} did not show "${expected}". See ${DEV_LOG}`).toContainText(expected, {
    ignoreCase: true,
    useInnerText: true,
    timeout: PAGE_TEXT_TIMEOUT_MS,
  });
}

/** Opens `path`, waits until it shows `expected`, its fonts have loaded, and nothing is moving. Removes the Next.js dev tools badge. */
export async function openPage(page: Page, path: string, expected: string) {
  await page.goto(path);
  await expectText(page, expected, path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.evaluate(() => document.querySelectorAll("nextjs-portal").forEach((e) => e.remove()));
  await stillPage(page);
}

/**
 * True once no finite animation or transition has run for two frames in a row, so one starting as
 * another ends is waited for too; false after `timeoutMs`. Infinite ones (a spinner) and finished
 * fill-mode-forwards ones, which getAnimations() keeps, don't count.
 */
export function stillPage(page: Page, timeoutMs = PAGE_TEXT_TIMEOUT_MS) {
  return page.evaluate(async (timeout) => {
    const start = performance.now();
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    const moving = () =>
      document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getComputedTiming().endTime !== Infinity);
    for (;;) {
      const running = moving();
      if (!running.length) {
        await frame();
        await frame();
        if (!moving().length) return true;
      } else if (performance.now() - start >= timeout) {
        return false;
      } else {
        await Promise.race([Promise.all(running.map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 100))]);
      }
    }
  }, timeoutMs);
}

// How long the page must go without changing for settled() to call it ready.
const QUIET_MS = 300;

/**
 * Waits until the page is ready for a key press to be judged: React has hydrated <main>, and
 * nothing has been added to or removed from the page for a while, as when a client component
 * replaces its server skeleton. False if it never settles.
 */
export function settled(page: Page) {
  return page.evaluate(
    ({ quietMs, timeoutMs }) =>
      new Promise<boolean>((resolve) => {
        // The <main> shown now: after a client-side navigation Next.js keeps earlier pages' hidden,
        // and swaps a loading one for the page's.
        const hydrated = () => {
          const main = [...document.querySelectorAll("main")].find((el) => el.checkVisibility());
          return !main || Object.keys(main).some((key) => key.startsWith("__reactProps$"));
        };
        let changed = performance.now();
        const observer = new MutationObserver(() => (changed = performance.now()));
        observer.observe(document.body, { childList: true, subtree: true });
        const start = performance.now();
        const check = () => {
          const now = performance.now();
          const ready = hydrated() && now - changed >= quietMs;
          if (!ready && now - start < timeoutMs) return void setTimeout(check, 50);
          observer.disconnect();
          resolve(ready);
        };
        check();
      }),
    { quietMs: QUIET_MS, timeoutMs: PAGE_TEXT_TIMEOUT_MS },
  );
}

/** Whether React has hydrated the element, so a click on it or a value typed into it isn't lost. */
function hydrated(target: Locator) {
  return target
    .evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactProps$")), undefined, { timeout: 1_000 })
    .catch(() => false);
}

async function waitForHydrated(target: Locator, state: State, step: ClickStep | FillStep) {
  const message = `State "${state.name}": nothing hydrated matches ${JSON.stringify(step)}`;
  await expect.poll(() => hydrated(target), { message, timeout: PAGE_TEXT_TIMEOUT_MS }).toBe(true);
}

/**
 * Whether the input `step` typed into holds its value in React's own props, not just on screen, or
 * has gone, as a submit takes it away. Doesn't wait for the input, which a submit may remove meanwhile.
 */
function holds(page: Page, step: FillStep) {
  return page.locator(step.fill).evaluateAll((els, value) => {
    const el = els[0];
    if (!el) return true;
    const props = (el as unknown as Record<string, { value?: string }>)[Object.keys(el).find((key) => key.startsWith("__reactProps$"))!];
    return (props && "value" in props ? props.value : (el as HTMLInputElement).value) === value;
  }, step.value);
}

/** Types `step.value` through the input's own setter, as a paste past its maxLength would, until React holds it. */
async function fill(page: Page, state: State, step: FillStep) {
  const field = page.locator(step.fill).first();
  await waitForHydrated(field, state, step);
  await expect(async () => {
    await field.evaluate((el, value) => {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, step.value);
    expect(await holds(page, step), `State "${state.name}": React didn't hold "${step.value}" in ${step.fill}`).toBe(true);
  }).toPass({ timeout: REACTION_TIMEOUT_MS });
}

/**
 * Clicks the first element `step` names, once hydrated, noting it as the opener a dialog returns
 * focus to: the first one shown, as the header has a menu trigger for each width, or else one the
 * width hides, such as a laptop's Save posting on a phone, which only the page's own click reaches.
 */
async function click(page: Page, state: State, step: ClickStep) {
  const all = step.text ? page.locator(step.click).filter({ hasText: step.text }) : page.locator(step.click);
  await waitForHydrated(all.first(), state, step);
  const shown = all.filter({ visible: true }).first();
  const target = (await shown.count()) ? shown : all.first();
  await target.evaluate((el) => {
    const opened = window as unknown as { __clicked?: Element[] };
    (opened.__clicked ??= []).push(el);
  });
  if (target === shown) return target.click(step.position ? { position: step.position } : {});
  // As a pointer would: focus, then pointerdown, which opens a Radix menu, then the click.
  await target.evaluate((el: HTMLElement) => {
    el.focus();
    el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" }));
    el.click();
  });
}

/**
 * Runs a state's steps, each waiting for React to hydrate its target and for its effect, then waits
 * for the state's text. Before a click, a value typed so far that React lost is typed again; one
 * whose input has gone was submitted and is left behind, as the passcode is once the journey opens.
 */
export async function enterState(page: Page, state: State) {
  const filled: FillStep[] = [];
  for (const step of state.steps) {
    if ("fill" in step) {
      await fill(page, state, step);
      filled.push(step);
      continue;
    }
    for (const typed of filled) {
      if (!(await holds(page, typed))) await fill(page, state, typed);
    }
    await click(page, state, step);
    if (!(await settled(page)))
      throw new Error(`State "${state.name}": after clicking ${JSON.stringify(step)}, the page was still changing`);
  }
  await expectText(page, state.expect, `State "${state.name}"`);
  await stillPage(page);
}
