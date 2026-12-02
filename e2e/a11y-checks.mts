// What npm run a11y checks on a page as it stands, each returning one line per problem: axe-core's
// rules, reflow, the skip link, a dialog's keyboard use, the header's links, and the phone rules.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { REACTION_TIMEOUT_MS, settled, stillPage } from "./browser.mts";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa", "best-practice"];
const TOUCH_TARGET = 44;
// Under this, iOS Safari zooms in on a focused field and stays zoomed.
const FIELD_FONT_SIZE = 16;

// Interactive elements allowed under 44px, each with its reason (docs/guidelines/mobile.md). Add
// { selector, reason } here rather than loosening the check.
const TOUCH_TARGET_EXCEPTIONS: { selector: string; reason: string }[] = [];

/** Polls `read` until `done` holds of what it returns; after `timeoutMs`, the last value with `timedOut`. */
async function waitFor<T>(read: () => Promise<T>, done: (value: T) => boolean, timeoutMs = REACTION_TIMEOUT_MS) {
  const deadline = performance.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (done(value)) return { value, timedOut: false };
    if (performance.now() >= deadline) return { value, timedOut: true };
    await new Promise((r) => setTimeout(r, 100));
  }
}

/** axe violations on the page at rest, one line per failing element. */
export async function axeProblems(page: Page) {
  await stillPage(page);
  const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  return violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id} (${v.impact}): ${n.target.join(" ")}: ${(n.failureSummary ?? "").split("\n").slice(1).join(" ").trim()}`),
  );
}

/** Elements wider than the viewport when the page scrolls sideways, outermost first. */
export function reflowProblems(page: Page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= width) return [];
    const name = (el: Element) => [el.tagName.toLowerCase() + (el.id ? `#${el.id}` : ""), ...[...el.classList].slice(0, 3)].join(".");
    const wide = [...document.body.querySelectorAll("*")].filter((el) => el.getBoundingClientRect().right > width + 1);
    // Only the outermost: their children overflow because they do.
    return wide
      .filter((el) => !wide.includes(el.parentElement!))
      .slice(0, 5)
      .map((el) => `scrolls sideways at ${width}px: ${name(el)} ends at ${Math.round(el.getBoundingClientRect().right)}px`);
  });
}

/** The focused element as a problem names it: its tag and the start of its label. */
function focusedName() {
  const el = document.activeElement!;
  const label = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40);
  return el === document.body ? "<body>" : `<${el.tagName.toLowerCase()}> "${label}"`;
}

/**
 * The skip link: the first Tab lands on it and it leads into the page's one <main>. Each press and
 * judgment waits for the page to settle, so a slow machine (CI) judges the same page a fast one does.
 */
export async function skipLinkProblems(page: Page) {
  if (!(await settled(page))) return ["the page was still changing, so the skip link wasn't checked"];
  await page.keyboard.press("Tab");
  await settled(page);
  const first = await page.evaluate(() => {
    const el = document.activeElement!;
    const mains = document.querySelectorAll("main");
    const problems = [];
    if (el.getAttribute("href") !== "#main")
      problems.push(
        `the first Tab lands on <${el.tagName.toLowerCase()}> "${(el.textContent ?? "").trim().slice(0, 40)}", not the skip link`,
      );
    if (mains.length !== 1 || mains[0].id !== "main")
      problems.push(`the skip link needs exactly one <main id="main">; found ${mains.length} <main>`);
    return problems;
  });
  if (first.length) return first;
  await page.keyboard.press("Enter");
  await settled(page);
  await page.keyboard.press("Tab");
  await settled(page);
  const after = await page.evaluate(`(() => {
    const main = document.querySelector("main");
    if (main.contains(document.activeElement) || !main.querySelector("a, button, input, select, textarea, summary, [tabindex]")) return null;
    return (${focusedName})();
  })()`);
  return after ? [`after the skip link, Tab doesn't continue inside <main>; it lands on ${after}`] : [];
}

type Focus = { name: string; dialogOpen: boolean; dialogs: number; inDialog: boolean; asking: boolean; onOpener: boolean };

/**
 * Where focus is, relative to the topmost open dialog and its opener: the control enterState last
 * clicked that's still on the page. A dialog opened from inside another outlives its opener, so
 * focus belongs back on the control that opened the first one.
 */
function focus(page: Page): Promise<Focus> {
  return page.evaluate(`(() => {
    const el = document.activeElement;
    // Only those shown: a dialog route Back has left stays in the page, hidden. A confirmation is an alert dialog.
    const dialogs = [...document.querySelectorAll(":is([role=dialog], [role=alertdialog])[data-state=open]")].filter((d) => d.checkVisibility());
    const dialog = dialogs[dialogs.length - 1];
    const opener = (window.__clicked ?? []).findLast((c) => c.isConnected);
    return {
      name: (${focusedName})(),
      dialogOpen: Boolean(dialog),
      dialogs: dialogs.length,
      inDialog: Boolean(dialog?.contains(el)),
      // The dialog asks before closing, as one holding unsaved changes does: focus on one of the alert's choices.
      asking: el.tagName === "BUTTON" && Boolean(dialog?.querySelector("[role=alert]")?.contains(el)),
      onOpener: el === opener,
    };
  })()`);
}

/** Tabs through the dialog more than once; the first Tab that leaves it for the page, else null. */
async function tabLeak(page: Page) {
  for (let i = 1; i <= 40; i++) {
    await page.keyboard.press("Tab");
    const now = await focus(page);
    // Tab may leave for the browser's own UI (focus shows as <body>), but never for the page.
    if (!now.inDialog && now.name !== "<body>") return `Tab ${i} leaves the dialog for ${now.name}`;
  }
  return null;
}

/** With focus on the unsaved changes prompt's choices, Escape is Keep editing: the dialog stays, focus in it. */
async function keepEditingProblem(page: Page, start: Focus) {
  if (!(await focus(page)).asking) return null;
  await page.keyboard.press("Escape");
  const kept = await waitFor(
    () => focus(page),
    (now) => now.dialogs >= start.dialogs && now.inDialog && !now.asking,
  );
  if (!kept.timedOut) return null;
  return `Escape in the unsaved changes prompt doesn't keep editing: after ${REACTION_TIMEOUT_MS / 1000}s, focus is on ${kept.value.name}`;
}

/**
 * Keyboard use of the topmost open modal dialog: focus starts and stays inside, Escape closes it (or
 * asks first when it holds unsaved changes, whose keep-editing choice must leave it open), and
 * focus returns to its opener.
 */
export async function dialogKeyboardProblems(page: Page) {
  const start = await focus(page);
  if (!start.dialogOpen) return [];
  const problems = [];
  if (!start.inDialog) problems.push(`focus starts outside the dialog, on ${start.name}`);
  const leak = await tabLeak(page);
  if (leak) problems.push(leak);
  const kept = await keepEditingProblem(page, start);
  if (kept) return [...problems, kept];
  await page.keyboard.press("Escape");
  // Until the dialog closes, or asks first; then until focus is back on its opener, which a busy machine hands back later.
  const closed = await waitFor(
    () => focus(page),
    (now) => now.dialogs < start.dialogs || now.asking,
  );
  if (closed.timedOut) return [...problems, `after Escape, the dialog was still open after ${REACTION_TIMEOUT_MS / 1000}s`];
  if (closed.value.asking) return problems;
  const back = await waitFor(
    () => focus(page),
    (now) => now.onOpener,
  );
  if (back.timedOut) problems.push(`after Escape, focus is on ${back.value.name}, not the control that opened the dialog`);
  return problems;
}

/**
 * Follows the link named `label` as a job seeker would at the current width: the sidebar's, or in
 * the menu that holds it. Clicked in the page, so the page stays scrolled where it was; false
 * while nothing matches yet (the page is still hydrating).
 */
function followHeaderLink(page: Page, label: string) {
  return page.evaluate(
    async ({ label, timeoutMs }) => {
      const hydrated = (el: Element | undefined) => el && Object.keys(el).some((key) => key.startsWith("__reactProps$"));
      const named = (els: NodeListOf<HTMLElement>) => [...els].find((el) => el.checkVisibility() && el.textContent?.trim() === label);
      let link = named(document.querySelectorAll('[data-slot="sidebar"] a'));
      if (!link) {
        // The header's or the sidebar's account menu, not + Add, which opens a menu too.
        const trigger = [
          ...document.querySelectorAll<HTMLElement>(':is(header, [data-slot="sidebar"]) button[aria-expanded]:not([aria-label="Add"])'),
        ].find((el) => el.checkVisibility());
        if (!hydrated(trigger)) return false;
        // A Radix menu opens on pointerdown and ignores the click; a dialog's trigger opens on the click.
        trigger!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" }));
        trigger!.click();
        for (let waited = 0; !link && waited < timeoutMs; waited += 50) {
          await new Promise((r) => setTimeout(r, 50));
          link = named(document.querySelectorAll("[role=dialog] a, [role=menu] a"));
        }
      }
      if (!hydrated(link)) return false;
      link!.click();
      return true;
    },
    { label, timeoutMs: REACTION_TIMEOUT_MS },
  );
}

/**
 * Following the header's links from a page scrolled to its foot: each must open at its top. A page
 * Next.js kept from an earlier visit is scrolled by its router, which `scroll-behavior: smooth`
 * sent to the footer.
 */
export async function navigationScrollProblems(page: Page, tour: string[]) {
  const problems = [];
  for (const label of tour) {
    // cspell:disable-next-line -- "behavior" is the DOM API's own name.
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    const from = new URL(page.url()).pathname;
    const clicked = await waitFor(() => followHeaderLink(page, label), Boolean, 15_000);
    if (clicked.timedOut) return [...problems, `no header link named "${label}" on ${from}`];
    await page.waitForURL((url) => url.pathname !== from, { timeout: 15_000 });
    await settled(page);
    await stillPage(page);
    // A smooth scroll isn't an animation stillPage waits for, so wait until scrollY holds still.
    const top = await page.evaluate(async () => {
      let last = -1;
      for (let i = 0; i < 20 && Math.round(scrollY) !== last; i++) {
        last = Math.round(scrollY);
        await new Promise((r) => setTimeout(r, 250));
      }
      return Math.round(scrollY);
    });
    const to = new URL(page.url()).pathname;
    if (top !== 0) problems.push(`following "${label}" from ${from} opened ${to} scrolled ${top}px down, not at its top`);
  }
  return problems;
}

/** One line per interactive element whose hit area is under 44×44px, inline text links excepted. */
function touchTargetProblems(page: Page) {
  return page.evaluate(
    async ({ min, exceptions }) => {
      // Measure settled boxes: a dialog zooms in from 95%, so a mid-animation close button reads 42px wide.
      const finite = document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity);
      await Promise.all(finite.map((a) => a.finished.catch(() => {})));
      const name = (el: Element) => [el.tagName.toLowerCase() + (el.id ? `#${el.id}` : ""), ...[...el.classList].slice(0, 3)].join(".");
      const interactive =
        'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="menuitem"], [role="tab"], [tabindex]:not([tabindex="-1"])';
      const labelsOf = (el: Element) => [...((el as HTMLInputElement).labels ?? [])];
      // A control's hit area includes its label's: a click on the label toggles it.
      const rectOf = (el: Element) => {
        const boxes = [el, ...labelsOf(el)].map((e) => e.getBoundingClientRect());
        const [left, top] = [Math.min(...boxes.map((b) => b.left)), Math.min(...boxes.map((b) => b.top))];
        const [right, bottom] = [Math.max(...boxes.map((b) => b.right)), Math.max(...boxes.map((b) => b.bottom))];
        return { left, top, right, bottom, width: right - left, height: bottom - top };
      };
      const lands = (el: Element, hit: Element | null) => hit && (el.contains(hit) || labelsOf(el).some((label) => label.contains(hit)));
      // Pseudo-elements (a stretched link's ::after) enlarge the hit area without enlarging the box, so
      // probe what the pointer reaches around the element.
      const reached = (el: Element, r: ReturnType<typeof rectOf>) => {
        let [l, t, rr, b] = [Infinity, Infinity, -Infinity, -Infinity];
        for (let x = Math.floor(r.left - min); x <= Math.ceil(r.right + min); x += 2) {
          for (let y = Math.floor(r.top - min); y <= Math.ceil(r.bottom + min); y += 2) {
            if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight || !lands(el, document.elementFromPoint(x, y))) continue;
            [l, t, rr, b] = [Math.min(l, x), Math.min(t, y), Math.max(rr, x), Math.max(b, y)];
          }
        }
        return rr < 0 ? { width: 0, height: 0 } : { width: rr - l + 2, height: b - t + 2 };
      };
      // An inline text link sits in a run of other text; a nav link alone in its list item is not one.
      const isInlineLink = (el: HTMLElement) =>
        el.matches("a[href]") && getComputedStyle(el).display === "inline" && el.parentElement?.innerText.trim() !== el.innerText.trim();
      const skipped = (el: HTMLElement) =>
        !el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
        (el as HTMLButtonElement).disabled ||
        el.closest("[inert], [aria-hidden='true']") ||
        el.matches("a.skip-link, [href='#main']") ||
        isInlineLink(el) ||
        exceptions.some((s) => el.matches(s));
      // The problem with `el`'s hit area, or null: one visually hidden until focused has none.
      const problem = (el: HTMLElement) => {
        const r = rectOf(el);
        if (r.width <= 1 || r.height <= 1 || (r.width >= min && r.height >= min)) return null;
        // cspell:disable-next-line -- "center" and "behavior" are the DOM API's own values.
        el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
        const area = reached(el, rectOf(el));
        if (area.width >= min && area.height >= min) return null;
        const label = (el.getAttribute("aria-label") || el.innerText || (el as HTMLInputElement).value || "")
          .trim()
          .replace(/\s+/g, " ")
          .slice(0, 40);
        const size = `${Math.round(Math.max(r.width, area.width))}×${Math.round(Math.max(r.height, area.height))}`;
        return `touch target under ${min}×${min}px (${size}): ${name(el)} "${label}"`;
      };
      const found = [...document.querySelectorAll<HTMLElement>(interactive)]
        .filter((el) => !skipped(el))
        .flatMap((el) => problem(el) ?? []);
      // cspell:disable-next-line -- "behavior" is the DOM API's own name.
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      return found;
    },
    { min: TOUCH_TARGET, exceptions: TOUCH_TARGET_EXCEPTIONS.map((e) => e.selector) },
  );
}

/** One line per shown text field under 16px, so a phone would zoom in on it, and per shown element whose text an ellipsis cuts off. */
function fieldAndClippedProblems(page: Page) {
  return page.evaluate((minFont) => {
    const name = (el: Element) => [el.tagName.toLowerCase() + (el.id ? `#${el.id}` : ""), ...[...el.classList].slice(0, 3)].join(".");
    const shown = (el: Element) => el.checkVisibility({ visibilityProperty: true });
    const found = [];
    for (const el of document.querySelectorAll('select, textarea, input:not([type="checkbox"], [type="radio"], [type="hidden"])')) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (shown(el) && size < minFont) found.push(`field under ${minFont}px (${size}px), so a phone zooms in on it: ${name(el)}`);
    }
    for (const el of document.body.querySelectorAll("*")) {
      if (getComputedStyle(el).textOverflow !== "ellipsis" || !shown(el) || el.scrollWidth <= el.clientWidth) continue;
      found.push(`text cut off with an ellipsis: ${name(el)} "${(el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}"`);
    }
    return found;
  }, FIELD_FONT_SIZE);
}

/** The phone rules (docs/guidelines/mobile.md): hit areas, field font sizes, and clipped text. */
export async function phoneProblems(page: Page) {
  return [...(await touchTargetProblems(page)), ...(await fieldAndClippedProblems(page))];
}
