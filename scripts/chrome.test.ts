import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  dialogKeyboardProblems,
  enterState,
  launchChrome,
  openPage,
  seenText,
  showsText,
  skipLinkProblems,
  stillPageExpression,
} from "./chrome.mjs";

describe("showsText", () => {
  // smoke reads the HTML and capture innerText, which applies text-transform.
  it("matches a label in an uppercase style however it was read", () => {
    expect(showsText('<p class="type-eyebrow">Coming up</p>', "Coming up")).toBe(true);
    expect(showsText("COMING UP", "Coming up")).toBe(true);
  });

  it("fails text the page doesn't show, and a page with none", () => {
    expect(showsText("Coming soon", "Coming up")).toBe(false);
    expect(showsText(undefined, "Coming up")).toBe(false);
  });
});

describe("seenText", () => {
  it("quotes the page's text on one line", () => {
    expect(seenText("Application error\n\n  Digest: 123 ")).toBe('"Application error Digest: 123"');
  });

  it("cuts long text short", () => {
    expect(seenText("a".repeat(400))).toBe(`"${"a".repeat(300)}…"`);
  });

  it("says when the page showed nothing", () => {
    expect(seenText(" \n")).toBe("nothing");
    expect(seenText(undefined)).toBe("nothing");
  });
});

/**
 * A page with a skip link, a header link before <main> and a footer link after it. `main` is its
 * content; `hydrate` marks <main> as hydrated by React, as settled() looks for, after `delayMs`.
 */
function page({ before = "", main, delayMs = 0, later = "" }: { before?: string; main: string; delayMs?: number; later?: string }) {
  const html = `<!doctype html><title>t</title><body>
    <a href="#main">Skip to content</a>${before}<header><a href="/home">Home</a></header>
    <main id="main">${main}</main>
    <footer><a href="/privacy">Privacy Policy</a></footer>
    <script>
      setTimeout(() => {
        const main = document.querySelector("main");
        main.insertAdjacentHTML("beforeend", ${JSON.stringify(later)});
        main.__reactProps$test = {};
      }, ${delayMs});
    </script>`;
  return html;
}

// Each block below has a Chrome of its own, so the blocks run at once, the file's waits overlap, and
// the unit tests finish sooner; the tests inside a block share its page, so they run in turn.
describe.concurrent("skipLinkProblems", () => {
  let chrome: Awaited<ReturnType<typeof launchChrome>>;
  beforeAll(async () => {
    chrome = await launchChrome();
    await chrome.send("Page.enable");
  }, 30_000);
  afterAll(() => chrome?.close());

  // On about:blank, not a data: URL, where Chrome blocks the skip link's jump as a navigation.
  async function check(html: string) {
    await openPage(chrome, "about:blank", "");
    const { frameTree } = await chrome.send("Page.getFrameTree");
    await chrome.send("Page.setDocumentContent", { frameId: frameTree.frame.id, html });
    return skipLinkProblems(chrome);
  }

  it.sequential("passes a skip link that leads into <main>", async () => {
    expect(await check(page({ main: "<button>Open</button>" }))).toEqual([]);
  });

  it.sequential("waits for content that replaces a skeleton after load", async () => {
    expect(await check(page({ main: "<p>Loading…</p>", delayMs: 1000, later: "<button>Open</button>" }))).toEqual([]);
  });

  it.sequential("fails a skip link whose target isn't the <main>", async () => {
    // An earlier element holds id="main", so the link jumps there and Tab reaches the header first.
    expect(await check(page({ before: '<div id="main"></div>', main: "<button>Open</button>" }))).toEqual([
      'after the skip link, Tab doesn\'t continue inside <main>; it lands on <a> "Home"',
    ]);
  });

  // The journey sends a skeleton and swaps in its controls once the browser knows the viewer's
  // time zone, so the check must judge <main> after late content arrives; judged before, this
  // page would pass.
  it.sequential("fails a skip link whose target isn't the <main>, once late content arrives", async () => {
    expect(
      await check(page({ before: '<div id="main"></div>', main: "<p>Loading…</p>", delayMs: 1000, later: "<button>Open</button>" })),
    ).toEqual(['after the skip link, Tab doesn\'t continue inside <main>; it lands on <a> "Home"']);
  });
});

describe.concurrent("stillPageExpression", () => {
  let chrome: Awaited<ReturnType<typeof launchChrome>>;
  beforeAll(async () => {
    chrome = await launchChrome();
    await chrome.send("Page.enable");
  }, 30_000);
  afterAll(() => chrome?.close());

  /** How long, in ms, the page `html` takes to be still, and whether it got there. */
  async function settle(html: string, timeoutMs = 5000) {
    await chrome.send("Page.navigate", { url: "about:blank" });
    const { frameTree } = await chrome.send("Page.getFrameTree");
    await chrome.send("Page.setDocumentContent", { frameId: frameTree.frame.id, html });
    const started = performance.now();
    const { result } = await chrome.send("Runtime.evaluate", {
      expression: stillPageExpression(timeoutMs),
      awaitPromise: true,
      returnByValue: true,
    });
    return { still: result.value, ms: performance.now() - started };
  }

  const keyframes = "<style>@keyframes in { from { opacity: 0 } to { opacity: 1 } } .spin { animation: in 1s infinite }</style>";

  // a notice animating in covered a link and failed target-size on /applications/new.
  it.sequential("waits for an animation to end, and one that starts later", async () => {
    const html = `${keyframes}<p style="animation: in 600ms">Added</p><script>
      setTimeout(() => document.body.insertAdjacentHTML("beforeend", '<p style="animation: in 400ms">Later</p>'), 500);
    </script>`;
    const { still } = await settle(html);
    expect(still).toBe(true);
    // Asked of the page, not timed from here: the page's clock starts before settle's, by as much as a
    // busy runner takes to set its content, so a stopwatch here can read short.
    const { result } = await chrome.send("Runtime.evaluate", {
      expression: `[document.querySelectorAll("p").length, document.getAnimations().filter((a) => a.playState === "running").length]`,
      returnByValue: true,
    });
    expect(result.value).toEqual([2, 0]);
  });

  it.sequential("doesn't wait on a spinner, or on a finished animation that holds its last frame", async () => {
    const { still, ms } = await settle(`${keyframes}<p class="spin">…</p><p style="animation: in 10ms forwards">Saved</p>`);
    expect(still).toBe(true);
    expect(ms).toBeLessThan(1000);
  });

  it.sequential("gives up after its timeout", async () => {
    expect(await settle(`${keyframes}<p style="animation: in 5s">Slow</p>`, 300)).toMatchObject({ still: false });
  });
});

/**
 * An open dialog over the control that opened it, with focus inside and Tab kept there. Escape
 * closes it after `closeMs` (never, when null) and moves focus back to the opener after `returnMs`
 * more (never, when null), as a dialog finishing its close on a busy machine does.
 */
function dialogPage({ closeMs = 0, returnMs }: { closeMs?: number | null; returnMs: number | null }) {
  return `<!doctype html><title>t</title><body>
    <button id="opener">Open</button>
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

describe.concurrent("dialogKeyboardProblems", () => {
  let chrome: Awaited<ReturnType<typeof launchChrome>>;
  beforeAll(async () => {
    chrome = await launchChrome();
    await chrome.send("Page.enable");
  }, 30_000);
  afterAll(() => chrome?.close());

  async function check(html: string) {
    await openPage(chrome, "about:blank", "");
    const { frameTree } = await chrome.send("Page.getFrameTree");
    await chrome.send("Page.setDocumentContent", { frameId: frameTree.frame.id, html });
    return dialogKeyboardProblems(chrome);
  }

  it.sequential("passes a dialog that returns focus to its opener at once", async () => {
    expect(await check(dialogPage({ returnMs: 0 }))).toEqual([]);
  });

  // the check read focus a fixed 400 ms after Escape, so on a machine busy with another
  // checkout's checks it reported focus on <body> before the dialog had handed it back.
  it.sequential("waits for a dialog that returns focus to its opener 1 s after Escape", async () => {
    expect(await check(dialogPage({ returnMs: 1000 }))).toEqual([]);
  });

  it.sequential("waits for a dialog that takes 1 s to close", async () => {
    expect(await check(dialogPage({ closeMs: 1000, returnMs: 0 }))).toEqual([]);
  });

  it.sequential(
    "fails a dialog that never returns focus",
    async () => {
      expect(await check(dialogPage({ returnMs: null }))).toEqual([
        "after Escape, focus is on <body>, not the control that opened the dialog",
      ]);
    },
    15_000,
  );

  it.sequential(
    "fails a dialog Escape never closes, naming how long it waited",
    async () => {
      expect(await check(dialogPage({ closeMs: null, returnMs: null }))).toEqual(["after Escape, the dialog was still open after 5s"]);
    },
    15_000,
  );
});

describe.concurrent("enterState", () => {
  let chrome: Awaited<ReturnType<typeof launchChrome>>;
  beforeAll(async () => {
    chrome = await launchChrome();
    await chrome.send("Page.enable");
  }, 30_000);
  afterAll(() => chrome?.close());

  // A share link's passcode: the right one replaces the form with the journey, whose menu the next
  // step opens. The passcode's input is gone by then, so there's nothing to type it into again.
  const passcodePage = `<!doctype html><title>t</title><body>
    <form><input name="passcode"><button type="submit">See Test</button></form>
    <script>
      const hydrated = (el) => (el["__reactProps$test"] = {});
      document.querySelectorAll("input, button").forEach(hydrated);
      document.querySelector("form").addEventListener("submit", (event) => {
        event.preventDefault();
        document.body.innerHTML = '<header><button aria-expanded="false">Menu</button></header>';
        const menu = document.querySelector("header button");
        hydrated(menu);
        menu.addEventListener("click", () => document.body.append("Lock"));
      });
    </script>`;

  it.sequential(
    "goes on past a typed field its submit left behind",
    async () => {
      await openPage(chrome, "about:blank", "");
      const { frameTree } = await chrome.send("Page.getFrameTree");
      await chrome.send("Page.setDocumentContent", { frameId: frameTree.frame.id, html: passcodePage });
      await expect(
        enterState(chrome, {
          name: "share-link-journey-menu",
          steps: [
            { fill: 'input[name="passcode"]', value: "maple-river-42" },
            { click: 'button[type="submit"]', text: "See Test" },
            { click: "header button[aria-expanded]" },
          ],
          expect: "Lock",
        }),
      ).resolves.toBeUndefined();
    },
    30_000,
  );
});
