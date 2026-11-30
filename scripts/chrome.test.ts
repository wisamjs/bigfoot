import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { launchChrome, openPage, seenText, showsText, skipLinkProblems, stateDetails, stillPageExpression } from "./chrome.mjs";

describe("showsText", () => {
  // BIG-261: smoke reads the HTML and capture innerText, which applies text-transform.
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

describe("stateDetails", () => {
  it("says where the page was and that no dialog was open", () => {
    expect(stateDetails({ url: "/applications", reloaded: false })).toBe("The page was at /applications; no dialog was open.");
  });

  it("says when the page reloaded during the state", () => {
    expect(stateDetails({ url: "/applications?added=1", reloaded: true })).toBe(
      "The page was at /applications?added=1 and had reloaded during the state; no dialog was open.",
    );
  });

  it("quotes an open dialog", () => {
    expect(stateDetails({ url: "/applications/new", reloaded: false, dialog: "Add application\nCouldn’t save." })).toBe(
      'The page was at /applications/new; its dialog showed "Add application Couldn’t save.".',
    );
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

describe("skipLinkProblems", () => {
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

  it("passes a skip link that leads into <main>", async () => {
    expect(await check(page({ main: "<button>Open</button>" }))).toEqual([]);
  });

  it("waits for content that replaces a skeleton after load", async () => {
    expect(await check(page({ main: "<p>Loading…</p>", delayMs: 1000, later: "<button>Open</button>" }))).toEqual([]);
  });

  it("fails a skip link whose target isn't the <main>", async () => {
    // An earlier element holds id="main", so the link jumps there and Tab reaches the header first.
    expect(await check(page({ before: '<div id="main"></div>', main: "<button>Open</button>" }))).toEqual([
      'after the skip link, Tab doesn\'t continue inside <main>; it lands on <a> "Home"',
    ]);
  });

  // BIG-215: the journey sends a skeleton with nothing to focus and swaps in its controls once the
  // browser knows the viewer's time zone. The check judged whatever <main> held at that moment, so a
  // slow machine could judge the skeleton and a fast one the controls. Judged before the content
  // arrives, this page would pass.
  it("fails a skip link whose target isn't the <main>, once late content arrives", async () => {
    expect(
      await check(page({ before: '<div id="main"></div>', main: "<p>Loading…</p>", delayMs: 1000, later: "<button>Open</button>" })),
    ).toEqual(['after the skip link, Tab doesn\'t continue inside <main>; it lands on <a> "Home"']);
  });
});

describe("stillPageExpression", () => {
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
    const started = Date.now();
    const { result } = await chrome.send("Runtime.evaluate", {
      expression: stillPageExpression(timeoutMs),
      awaitPromise: true,
      returnByValue: true,
    });
    return { still: result.value, ms: Date.now() - started };
  }

  const keyframes = "<style>@keyframes in { from { opacity: 0 } to { opacity: 1 } } .spin { animation: in 1s infinite }</style>";

  // BIG-261: a notice animating in covered a link and failed target-size on /applications/new.
  it("waits for an animation to end, and one that starts later", async () => {
    const html = `${keyframes}<p style="animation: in 600ms">Added</p><script>
      setTimeout(() => document.body.insertAdjacentHTML("beforeend", '<p style="animation: in 400ms">Later</p>'), 500);
    </script>`;
    const { still, ms } = await settle(html);
    expect(still).toBe(true);
    expect(ms).toBeGreaterThanOrEqual(800);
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
