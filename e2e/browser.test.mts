import { chromium, type Browser } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dialogKeyboardProblems, skipLinkProblems } from "./a11y-checks.mts";
import { enterState, pageTitle, settled, showsText, stillPage } from "./browser.mts";

describe("showsText", () => {
  // smoke reads the HTML and the browser innerText, which applies text-transform.
  it("matches a label in an uppercase style however it was read", () => {
    expect(showsText('<p class="type-eyebrow">Coming up</p>', "Coming up")).toBe(true);
    expect(showsText("COMING UP", "Coming up")).toBe(true);
  });

  it("fails text the page doesn't show, and a page with none", () => {
    expect(showsText("Coming soon", "Coming up")).toBe(false);
    expect(showsText(undefined, "Coming up")).toBe(false);
  });
});

describe("pageTitle", () => {
  it("names what fills a page's segments, so two entries for one route have titles of their own", () => {
    expect(pageTitle({ path: "/applications/[id]", signedIn: true, application: "Vercel" })).toBe("/applications/[id] Vercel (signed in)");
    expect(pageTitle({ path: "/applications/[id]", signedIn: true, params: { id: "not-an-application" } })).toBe(
      "/applications/[id] not-an-application (signed in)",
    );
    expect(
      pageTitle({ path: "/applications/[id]/interviews/[interviewId]", signedIn: true, application: "Figma", interview: "Technical" }),
    ).toBe("/applications/[id]/interviews/[interviewId] Figma Technical (signed in)");
    expect(pageTitle({ path: "/applications", query: "progress=waiting", signedIn: false })).toBe(
      "/applications?progress=waiting (signed out)",
    );
  });
});

// The installed Chrome, as the checks use. Each test has a page of its own, so the tests run at once
// and the file's waits overlap; a busy CI runner needs more than Vitest's 5s for one that waits.
let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ channel: "chrome" });
}, 30_000);
afterAll(() => browser?.close());

/** A page of its own holding `html`, on about:blank: a data: URL blocks the skip link's jump as a navigation. */
async function pageWith(html: string) {
  const page = await (await browser.newContext()).newPage();
  await page.setContent(html);
  return page;
}

/**
 * A page with a skip link, a header link before <main> and a footer link after it. `main` is its
 * content; after `delayMs`, `later` is added and <main> is marked hydrated by React.
 */
function skipLinkPage({ before = "", main, delayMs = 0, later = "" }: { before?: string; main: string; delayMs?: number; later?: string }) {
  return `<a href="#main">Skip to content</a>${before}<header><a href="/home">Home</a></header>
    <main id="main">${main}</main>
    <footer><a href="/privacy">Privacy Policy</a></footer>
    <script>
      setTimeout(() => {
        const main = document.querySelector("main");
        main.insertAdjacentHTML("beforeend", ${JSON.stringify(later)});
        main.__reactProps$test = {};
      }, ${delayMs});
    </script>`;
}

describe.concurrent("skipLinkProblems", { timeout: 15_000 }, () => {
  const check = async (html: string) => skipLinkProblems(await pageWith(html));

  it("passes a skip link that leads into <main>", async () => {
    expect(await check(skipLinkPage({ main: "<button>Open</button>" }))).toEqual([]);
  });

  it("waits for content that replaces a skeleton after load", async () => {
    expect(await check(skipLinkPage({ main: "<p>Loading…</p>", delayMs: 1000, later: "<button>Open</button>" }))).toEqual([]);
  });

  // An earlier element holds id="main", so the link jumps there and Tab reaches the header first.
  it("fails a skip link whose target isn't the <main>", async () => {
    expect(await check(skipLinkPage({ before: '<div id="main"></div>', main: "<button>Open</button>" }))).toEqual([
      'after the skip link, Tab doesn\'t continue inside <main>; it lands on <a> "Home"',
    ]);
  });

  // The journey swaps its skeleton for its controls once the browser knows the viewer's time zone,
  // so the check must judge <main> after late content arrives; judged before, this page would pass.
  it("fails a skip link whose target isn't the <main>, once late content arrives", async () => {
    const html = skipLinkPage({ before: '<div id="main"></div>', main: "<p>Loading…</p>", delayMs: 1000, later: "<button>Open</button>" });
    expect(await check(html)).toEqual(['after the skip link, Tab doesn\'t continue inside <main>; it lands on <a> "Home"']);
  });
});

describe.concurrent("stillPage", { timeout: 15_000 }, () => {
  const keyframes = "<style>@keyframes in { from { opacity: 0 } to { opacity: 1 } } .spin { animation: in 1s infinite }</style>";

  async function settle(html: string, timeoutMs = 5000) {
    const page = await pageWith(html);
    const started = performance.now();
    return { page, still: await stillPage(page, timeoutMs), ms: performance.now() - started };
  }

  // A notice animating in covered a link and failed target-size.
  it("waits for an animation to end, and one that starts later", async () => {
    const html = `${keyframes}<p style="animation: in 600ms">Added</p><script>
      setTimeout(() => document.body.insertAdjacentHTML("beforeend", '<p style="animation: in 400ms">Later</p>'), 500);
    </script>`;
    const { page, still } = await settle(html);
    expect(still).toBe(true);
    // Asked of the page, not timed from here: the page's clock starts first, by as much as a busy runner takes to set it.
    const now = await page.evaluate(() => [
      document.querySelectorAll("p").length,
      document.getAnimations().filter((a) => a.playState === "running").length,
    ]);
    expect(now).toEqual([2, 0]);
  });

  it("doesn't wait on a spinner, or on a finished animation that holds its last frame", async () => {
    const { still, ms } = await settle(`${keyframes}<p class="spin">…</p><p style="animation: in 10ms forwards">Saved</p>`);
    expect(still).toBe(true);
    expect(ms).toBeLessThan(1000);
  });

  it("gives up after its timeout", async () => {
    expect(await settle(`${keyframes}<p style="animation: in 5s">Slow</p>`, 300)).toMatchObject({ still: false });
  });
});

// After a client-side navigation, Next.js keeps the page left hidden and swaps a loading <main> for
// the new page's. Judged by the <main> first found, the header's links waited out the timeout.
describe("settled", () => {
  it("judges the <main> shown now, once a new one replaces the one first found", async () => {
    const page = await pageWith(`<main hidden>Home</main><main>Loading…</main>
      <script>
        setTimeout(() => {
          const main = document.createElement("main");
          main.textContent = "Applications";
          main.__reactProps$test = {};
          document.querySelector("main:not([hidden])").replaceWith(main);
        }, 200);
      </script>`);
    const started = performance.now();
    expect(await settled(page)).toBe(true);
    expect(performance.now() - started).toBeLessThan(5000);
  }, 30_000);
});

/**
 * An open dialog over the control that opened it, with focus inside and Tab kept there. Escape
 * closes it after `closeMs` (never, when null) and moves focus back to the opener after `returnMs`
 * more (never, when null), as a dialog finishing its close on a busy machine does.
 */
function dialogPage({ closeMs = 0, returnMs }: { closeMs?: number | null; returnMs: number | null }) {
  return `<button id="opener">Open</button>
    <div role="dialog" data-state="open"><button id="close">Close</button></div>
    <script>
      const opener = document.getElementById("opener");
      const close = document.getElementById("close");
      window.__clicked = [opener];
      close.focus();
      document.addEventListener("keydown", (event) => {
        if (event.key === "Tab") {
          event.preventDefault();
          close.focus();
        }
        if (event.key !== "Escape" || ${closeMs === null}) return;
        setTimeout(() => {
          document.querySelector("[role=dialog]").remove();
          if (${returnMs !== null}) setTimeout(() => opener.focus(), ${returnMs ?? 0});
        }, ${closeMs ?? 0});
      });
    </script>`;
}

describe.concurrent("dialogKeyboardProblems", { timeout: 15_000 }, () => {
  const check = async (html: string) => dialogKeyboardProblems(await pageWith(html));

  it("passes a dialog that returns focus to its opener at once", async () => {
    expect(await check(dialogPage({ returnMs: 0 }))).toEqual([]);
  });

  // The check once read focus a fixed 400 ms after Escape, so on a busy machine it reported focus on
  // <body> before the dialog had handed it back.
  it("waits for a dialog that returns focus to its opener 1 s after Escape", async () => {
    expect(await check(dialogPage({ returnMs: 1000 }))).toEqual([]);
  });

  it("waits for a dialog that takes 1 s to close", async () => {
    expect(await check(dialogPage({ closeMs: 1000, returnMs: 0 }))).toEqual([]);
  });

  it("fails a dialog that never returns focus", async () => {
    expect(await check(dialogPage({ returnMs: null }))).toEqual([
      "after Escape, focus is on <body>, not the control that opened the dialog",
    ]);
  }, 15_000);

  it("fails a dialog Escape never closes, naming how long it waited", async () => {
    expect(await check(dialogPage({ closeMs: null, returnMs: null }))).toEqual(["after Escape, the dialog was still open after 5s"]);
  }, 15_000);
});

describe("enterState", () => {
  // A share link's passcode: the right one replaces the form with the journey, whose menu the next
  // step opens. The passcode's input is gone by then, so there's nothing to type it into again.
  const passcodePage = `<form><input name="passcode"><button type="submit">See Test</button></form>
    <script>
      const hydrated = (el) => (el["__reactProps$test"] = { value: el.value });
      const input = document.querySelector("input");
      input.addEventListener("input", () => hydrated(input));
      document.querySelectorAll("input, button").forEach(hydrated);
      document.querySelector("form").addEventListener("submit", (event) => {
        event.preventDefault();
        document.body.innerHTML = '<header><button aria-expanded="false">Menu</button></header>';
        const menu = document.querySelector("header button");
        hydrated(menu);
        menu.addEventListener("click", () => document.body.append("Lock"));
      });
    </script>`;

  it("goes on past a typed field its submit left behind", async () => {
    const page = await pageWith(passcodePage);
    const state = {
      name: "share-link-journey-menu",
      steps: [
        { fill: 'input[name="passcode"]', value: "maple-river-42" },
        { click: 'button[type="submit"]', text: "See Test" },
        { click: "header button[aria-expanded]" },
      ],
      expect: "Lock",
    };
    await expect(enterState(page, state)).resolves.toBeUndefined();
  }, 30_000);
});
