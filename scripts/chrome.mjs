// Headless Chrome over the DevTools protocol, shared by scripts/screenshots.mjs, scripts/a11y.mjs
// and scripts/capture.mjs, and the one way a page's text is matched, which scripts/smoke.mjs uses too. CHROME_PATH picks the binary (default: macOS Google Chrome, else the
// Linux one GitHub's runners have, which the unit tests use).
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MAC_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const chromePath = process.env.CHROME_PATH ?? (existsSync(MAC_CHROME) ? MAC_CHROME : "/usr/bin/google-chrome");

/**
 * The DevTools port Chrome picked, from the file it writes into its profile; undefined until then.
 * Chrome picks a free port (--remote-debugging-port=0) so checks running at once in several git
 * checkouts never connect to each other's browser.
 */
function devToolsPort(profile) {
  try {
    return readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0] || undefined;
  } catch {
    return undefined;
  }
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Long enough for `next dev` to compile a page on first request, which a cold server (CI) does.
const PAGE_TEXT_TIMEOUT_MS = 15_000;
// How long a key press or a typed value gets to take effect: a dialog closing, focus moving, React
// taking the value. Generous for a machine busy with another checkout's checks.
export const REACTION_TIMEOUT_MS = 5_000;

// Where the browser checks are: the page openPage loaded last, and the state enterState entered on
// it. A check stopped by its time limit (scripts/check-run.mjs) names it.
let place = "no page yet";
export const currentPlace = () => place;

/**
 * Polls `read` until `done` holds of what it returns, and returns that; after `timeoutMs`, returns
 * the last value read with `timedOut` true, so the caller can say what it waited for.
 */
export async function waitFor(read, done, timeoutMs = REACTION_TIMEOUT_MS) {
  const deadline = performance.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (done(value)) return { value, timedOut: false };
    if (performance.now() >= deadline) return { value, timedOut: true };
    await sleep(100);
  }
}

/**
 * Whether a page's `text` shows `expect`, ignoring case. Smoke reads the HTML and the browser
 * checks read `innerText`, which applies `text-transform`, so a label in an uppercase style
 * (type-eyebrow) reads "ADDED" to one and "Added" to the other; both match it this way.
 */
export function showsText(text, expect) {
  return (text ?? "").toLowerCase().includes(expect.toLowerCase());
}

/**
 * Loads `url`, waits until the page shows `expect` (so an error page is never checked or
 * captured), its fonts have loaded and nothing is moving. Removes the Next.js dev tools badge.
 */
export async function openPage(chrome, url, expect) {
  const { pathname, search } = new URL(url);
  place = url.startsWith("about:") ? url : pathname + search;
  const loaded = chrome.nextEvent("Page.loadEventFired");
  await chrome.send("Page.navigate", { url });
  await loaded;
  await expectText(chrome, expect, url, PAGE_TEXT_TIMEOUT_MS);
  await chrome.send("Runtime.evaluate", { expression: "document.fonts.ready.then(() => true)", awaitPromise: true });
  await chrome.send("Runtime.evaluate", { expression: `document.querySelectorAll("nextjs-portal").forEach((e) => e.remove())` });
  await stillPage(chrome);
}

/**
 * The expression stillPage() runs: resolves true once no animation or transition that ends is
 * running, two frames in a row (so one that starts as another ends is waited for too), or false
 * after `timeoutMs`. One that never ends (a spinner) can't be waited out, so it doesn't count; nor
 * does a finished one that holds its last frame (fill-mode-forwards), which getAnimations() keeps.
 */
export function stillPageExpression(timeoutMs = PAGE_TEXT_TIMEOUT_MS) {
  return `new Promise((resolve) => {
    const start = performance.now();
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    const moving = () => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getComputedTiming().endTime !== Infinity);
    const check = async () => {
      for (;;) {
        const running = moving();
        if (!running.length) {
          await frame();
          await frame();
          if (!moving().length) return resolve(true);
        } else if (performance.now() - start >= ${timeoutMs}) {
          return resolve(false);
        } else {
          await Promise.race([Promise.all(running.map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 100))]);
        }
      }
    };
    check();
  })`;
}

/**
 * Waits, within the page's usual timeout, until nothing on it is moving: a notice animating in can
 * cover a link mid-way and fail target-size, and a button fading back in fails contrast. A page
 * still moving after that is checked as it is.
 */
export async function stillPage(chrome) {
  await chrome.send("Runtime.evaluate", { expression: stillPageExpression(), awaitPromise: true, returnByValue: true });
}

/** How a failed wait quotes the page: enough of its text to tell what it was showing. */
export function seenText(text) {
  const seen = (text ?? "").replace(/\s+/g, " ").trim();
  if (!seen) return "nothing";
  return seen.length > 300 ? `"${seen.slice(0, 300)}…"` : `"${seen}"`;
}

/** Polls the page's text until it includes `expect`; after `timeoutMs`, fails with the last text seen. */
async function expectText(chrome, expect, where, timeoutMs = 0) {
  const deadline = performance.now() + timeoutMs;
  for (;;) {
    const { result } = await chrome.send("Runtime.evaluate", { expression: "document.body?.innerText" });
    if (showsText(result.value, expect)) return;
    if (performance.now() >= deadline) {
      throw new Error(
        `${where} did not show "${expect}"${timeoutMs ? ` within ${timeoutMs / 1000}s` : ""}; ` +
          `it showed ${seenText(result.value)}. See .next/dev/logs/next-development.log`,
      );
    }
    await sleep(250);
  }
}

/**
 * Runs a page state's steps (scripts/pages.mjs). A `click` step focuses and clicks the first element
 * matching it whose text includes `text`, once React has hydrated it, as a pointer click in Chrome does, so a dialog it opens
 * knows where to return focus. With `pointer: true` it presses instead of clicking, for a Radix menu,
 * which opens on pointerdown. A `fill` step types `value` into the first element matching it, once React has hydrated it.
 * Each step waits for its effect, not a fixed time: a fill until React holds the value, a click until
 * the page stops changing, failing when either takes too long. Then waits for the page to show the
 * state's `expect`, failing if it never does, and for nothing on it to be moving.
 */
export async function enterState(chrome, state) {
  place = `${place.split(" state ")[0]} state "${state.name}"`;
  const filled = [];
  for (const step of state.steps) {
    // Before a click (say a submit), the values typed so far must still be React's: one typed while
    // the page hydrates can be lost to the controlled input's state (Add application's states on a
    // cold dev server).
    if (!step.fill) await refillLost(chrome, state, filled);
    await runStep(chrome, state, step);
    if (step.fill) {
      filled.push(step);
      await expectHeld(chrome, state, step);
    } else if (!(await settled(chrome))) {
      throw new Error(
        `State "${state.name}": after clicking ${JSON.stringify(step)}, the page was still changing after ${SETTLE_TIMEOUT_MS / 1000}s`,
      );
    }
  }
  // Waits, not just checks: some states show text only once client components render, which a cold
  // server (CI) is slow to do.
  await expectText(chrome, state.expect, `State "${state.name}"`, PAGE_TEXT_TIMEOUT_MS);
  await stillPage(chrome);
}

/** The expression that runs one step, true when it matched an element. */
function stepExpression(step) {
  if (step.fill) {
    return `(() => {
        const el = document.querySelector(${JSON.stringify(step.fill)});
        // Not until React has hydrated the input: a value typed before then is lost to it.
        if (!el || !Object.keys(el).some((key) => key.startsWith("__reactProps$"))) return false;
        // Through the prototype's setter, so React sees the change on a controlled input.
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, ${JSON.stringify(step.value)});
        el.dispatchEvent(new Event("input", { bubbles: true }));
        return true;
      })()`;
  }
  return `(() => {
        const matches = [...document.querySelectorAll(${JSON.stringify(step.click)})]
          .filter((e) => e.textContent.includes(${JSON.stringify(step.text ?? "")}));
        // One that's shown first: the header has a menu trigger for each width, one hidden by CSS.
        const el = matches.find((e) => e.checkVisibility()) ?? matches[0];
        // Not until React has hydrated it: a click before then is lost, as a value typed is.
        if (!el || !Object.keys(el).some((key) => key.startsWith("__reactProps$"))) return false;
        el.focus();
        // A Radix menu opens on pointerdown and ignores the click; a dialog's trigger opens on the click.
        ${step.pointer ? 'el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" }));' : ""}
        el.click();
        (window.__clicked ??= []).push(el);
        return true;
      })()`;
}

async function runStep(chrome, state, step) {
  const expression = stepExpression(step);
  // Each step retries while the page hydrates.
  const attempts = PAGE_TEXT_TIMEOUT_MS / 250;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt) await sleep(250);
    if ((await chrome.send("Runtime.evaluate", { returnByValue: true, expression })).result.value) return;
  }
  const shown = await chrome.send("Runtime.evaluate", {
    returnByValue: true,
    expression: `location.pathname + ": " + document.body.innerText.replace(/\\s+/g, " ").slice(0, 300)`,
  });
  throw new Error(`State "${state.name}": nothing matches ${JSON.stringify(step)} on ${shown.result.value}`);
}

/** Whether the input a `fill` step typed into holds its value in React's own props, so a value the input shows but React's state never took doesn't count. */
async function holds(chrome, step) {
  const expression = `(() => {
    const el = document.querySelector(${JSON.stringify(step.fill)});
    const props = el && el[Object.keys(el).find((key) => key.startsWith("__reactProps$"))];
    return (props && "value" in props ? props.value : el?.value) === ${JSON.stringify(step.value)};
  })()`;
  return (await chrome.send("Runtime.evaluate", { returnByValue: true, expression })).result.value;
}

async function onPage(chrome, selector) {
  const expression = `document.querySelector(${JSON.stringify(selector)}) !== null`;
  return (await chrome.send("Runtime.evaluate", { returnByValue: true, expression })).result.value;
}

/** Waits until React holds the value `step` typed; fails the state when it never does. */
async function expectHeld(chrome, state, step) {
  if (!(await waitFor(() => holds(chrome, step), Boolean)).timedOut) return;
  throw new Error(
    `State "${state.name}": after typing into ${step.fill}, React didn't hold "${step.value}" after ${REACTION_TIMEOUT_MS / 1000}s`,
  );
}

/**
 * Types each of `filled` again whose input no longer holds its value. One that's gone was submitted
 * and left behind, as the passcode is once the journey opens.
 */
async function refillLost(chrome, state, filled) {
  for (const step of filled) {
    if (!(await onPage(chrome, step.fill)) || (await holds(chrome, step))) continue;
    await runStep(chrome, state, step);
    await expectHeld(chrome, state, step);
  }
}

async function press(chrome, key, keyCode) {
  for (const type of ["keyDown", "keyUp"]) {
    await chrome.send("Input.dispatchKeyEvent", { type, key, code: key, windowsVirtualKeyCode: keyCode });
  }
}

/**
 * Where focus is, relative to the open dialog and its opener: the control enterState last clicked
 * that's still on the page. A dialog opened from inside another (Delete application) outlives its
 * opener, so focus belongs back on the control that opened the first one.
 */
async function focus(chrome) {
  const { result } = await chrome.send("Runtime.evaluate", {
    returnByValue: true,
    expression: `(() => {
      const el = document.activeElement;
      // The topmost one: a popover such as the date picker's calendar can open over a dialog. Only
      // those shown: a dialog route Back has left (Add application) stays in the page,
      // hidden, as Next.js keeps a page it may return to. A confirmation is an alert dialog.
      const dialogs = [...document.querySelectorAll(":is([role=dialog], [role=alertdialog])[data-state=open]")].filter((d) => d.checkVisibility());
      const dialog = dialogs[dialogs.length - 1];
      const opener = (window.__clicked ?? []).findLast((c) => c.isConnected);
      const label = (el.getAttribute("aria-label") ?? el.textContent).trim().slice(0, 40);
      return {
        name: el === document.body ? "<body>" : \`<\${el.tagName.toLowerCase()}> "\${label}"\`,
        dialogOpen: Boolean(dialog),
        dialogs: dialogs.length,
        inDialog: Boolean(dialog?.contains(el)),
        // The dialog asks before closing, as one holding unsaved changes does: an alert with its
        // choices, focus on one of them.
        asking: el.tagName === "BUTTON" && Boolean(dialog?.querySelector("[role=alert]")?.contains(el)),
        onOpener: el === opener,
      };
    })()`,
  });
  return result.value;
}

/**
 * Keyboard use of the topmost open modal dialog, which unit tests can't check (their DOM has no focus
 * model): focus starts inside it, Tab never reaches the page behind it, Escape closes it (or, holding
 * unsaved changes, asks first, with focus on the choices: Add application), and focus returns
 * to the control that opened it. Where the Tabs stop depends on how many controls the dialog has: on
 * the prompt's choices, Escape is Keep editing (src/features/applications/unsaved-changes), which must
 * leave the dialog open with focus inside it, and the next Escape is checked as above. Returns one line
 * per problem; none when no dialog is open.
 */
export async function dialogKeyboardProblems(chrome) {
  const start = await focus(chrome);
  if (!start.dialogOpen) return [];
  const problems = [];
  if (!start.inDialog) problems.push(`focus starts outside the dialog, on ${start.name}`);
  const leak = await tabLeak(chrome);
  if (leak) problems.push(leak);
  const kept = await keepEditingProblem(chrome, start);
  if (kept) return [...problems, kept];
  await press(chrome, "Escape", 27);
  // Until the dialog closes, or asks first; then until focus is back on its opener (a dialog hands
  // focus back as it finishes closing, later on a busy machine).
  const closed = await waitFor(
    () => focus(chrome),
    (now) => now.dialogs < start.dialogs || now.asking,
  );
  if (closed.timedOut) return [...problems, `after Escape, the dialog was still open after ${REACTION_TIMEOUT_MS / 1000}s`];
  if (closed.value.asking) return problems;
  const back = await waitFor(
    () => focus(chrome),
    (now) => now.onOpener,
  );
  if (back.timedOut) problems.push(`after Escape, focus is on ${back.value.name}, not the control that opened the dialog`);
  return problems;
}

/** Tabs through the dialog more than once; the first Tab that leaves it for the page, else null. */
async function tabLeak(chrome) {
  // Enough presses to cycle through the largest dialog more than once.
  for (let i = 1; i <= 40; i++) {
    await press(chrome, "Tab", 9);
    const now = await focus(chrome);
    // Tab may leave for the browser's own UI (focus shows as <body>), but never for the page.
    if (!now.inDialog && now.name !== "<body>") return `Tab ${i} leaves the dialog for ${now.name}`;
  }
  return null;
}

/** With focus on the unsaved changes prompt's choices, Escape is Keep editing: the dialog stays, focus in it. */
async function keepEditingProblem(chrome, start) {
  if (!(await focus(chrome)).asking) return null;
  await press(chrome, "Escape", 27);
  // Until the prompt has gone with focus back in the dialog.
  const kept = await waitFor(
    () => focus(chrome),
    (now) => now.dialogs >= start.dialogs && now.inDialog && !now.asking,
  );
  if (!kept.timedOut) return null;
  return `Escape in the unsaved changes prompt doesn't keep editing: after ${REACTION_TIMEOUT_MS / 1000}s, focus is on ${kept.value.name}`;
}

// How long the page must go without changing for settled() to call it ready, and how long to wait for that.
const QUIET_MS = 300;
const SETTLE_TIMEOUT_MS = PAGE_TEXT_TIMEOUT_MS;

/**
 * The expression settled() runs: resolves true once React has hydrated <main> and nothing has been
 * added to or removed from the page for `quietMs`, or false after `timeoutMs`.
 */
function settledExpression(quietMs = QUIET_MS, timeoutMs = SETTLE_TIMEOUT_MS) {
  return `new Promise((resolve) => {
    const hydrated = () => {
      const main = document.querySelector("main");
      return !main || Object.keys(main).some((key) => key.startsWith("__reactProps$"));
    };
    let changed = performance.now();
    const observer = new MutationObserver(() => (changed = performance.now()));
    observer.observe(document.body, { childList: true, subtree: true });
    const start = performance.now();
    const check = () => {
      const now = performance.now();
      const ready = hydrated() && now - changed >= ${quietMs};
      if (ready || now - start >= ${timeoutMs}) {
        observer.disconnect();
        resolve(ready);
      } else setTimeout(check, 50);
    };
    check();
  })`;
}

/**
 * Waits until the page is ready for a key press to be judged: hydrated, and no longer swapping what
 * it shows (a client component replacing its server skeleton, as the journey does once the browser
 * knows the viewer's time zone). False if it never settles.
 */
async function settled(chrome) {
  const { result } = await chrome.send("Runtime.evaluate", {
    expression: settledExpression(),
    awaitPromise: true,
    returnByValue: true,
  });
  return result.value === true;
}

/**
 * The skip link on a freshly loaded page: the first Tab lands on it, and its target is the page's
 * one <main>. Pressing Enter on it scrolls there; Tab after that continues inside <main>.
 * Each press waits for the page to settle first, and each judgment after it, so a slow machine (CI)
 * judges the same page a fast one does, not one still swapping its skeleton for its content.
 * Returns one line per problem.
 */
export async function skipLinkProblems(chrome) {
  if (!(await settled(chrome))) return [`the page was still changing after ${SETTLE_TIMEOUT_MS / 1000}s, so the skip link wasn't checked`];
  await press(chrome, "Tab", 9);
  await settled(chrome);
  const { result } = await chrome.send("Runtime.evaluate", {
    returnByValue: true,
    expression: `(() => {
      const el = document.activeElement;
      const mains = document.querySelectorAll("main");
      const problems = [];
      if (el.getAttribute("href") !== "#main") problems.push(\`the first Tab lands on <\${el.tagName.toLowerCase()}> "\${el.textContent.trim().slice(0, 40)}", not the skip link\`);
      if (mains.length !== 1 || mains[0].id !== "main") problems.push(\`the skip link needs exactly one <main id="main">; found \${mains.length} <main>\`);
      return problems;
    })()`,
  });
  if (result.value.length) return result.value;
  await press(chrome, "Enter", 13);
  await settled(chrome);
  await press(chrome, "Tab", 9);
  await settled(chrome);
  const { result: after } = await chrome.send("Runtime.evaluate", {
    returnByValue: true,
    expression: `(() => {
      const main = document.querySelector("main");
      const el = document.activeElement;
      if (main.contains(el) || !main.querySelector("a, button, input, select, textarea, summary, [tabindex]")) return null;
      const label = (el.getAttribute("aria-label") ?? el.textContent).trim().slice(0, 40);
      return el === document.body ? "<body>" : \`<\${el.tagName.toLowerCase()}> "\${label}"\`;
    })()`,
  });
  return after.value ? [`after the skip link, Tab doesn't continue inside <main>; it lands on ${after.value}`] : [];
}

/** Starts headless Chrome and returns a DevTools client for its first tab. */
export async function launchChrome() {
  const profile = mkdtempSync(join(tmpdir(), "bigfoot-chrome-"));
  const chrome = spawn(
    chromePath,
    ["--headless=new", "--remote-debugging-port=0", "--hide-scrollbars", `--user-data-dir=${profile}`, "about:blank"],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  // Kept so a failed start can say why; Chrome logs harmless noise here on success.
  let stderr = "";
  chrome.stderr.on("data", (d) => (stderr = (stderr + d).slice(-4000)));
  let exitCode = null;
  const exited = new Promise((resolve) => chrome.once("exit", (code) => resolve((exitCode = code))));
  // A check that exits before closing Chrome (its time limit, scripts/check-run.mjs) stops it too.
  const killOnExit = () => chrome.kill();
  process.on("exit", killOnExit);
  // Chrome keeps writing to its profile until it exits, so remove the profile after that.
  const close = async () => {
    process.off("exit", killOnExit);
    chrome.kill();
    await exited;
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  };
  let page;
  // Up to 30s: a cold CI runner can be slow to start Chrome.
  for (let i = 0; i < 150 && !page && exitCode === null; i++) {
    try {
      const port = devToolsPort(profile);
      const targets = port ? await (await fetch(`http://127.0.0.1:${port}/json`)).json() : [];
      page = targets.find((t) => t.type === "page");
    } catch {}
    if (!page) await sleep(200);
  }
  if (!page) {
    await close();
    throw new Error(`Chrome did not start (CHROME_PATH=${chromePath}, exit code ${exitCode})\n${stderr}`);
  }

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  let nextId = 0;
  const replies = new Map();
  const listeners = [];
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    // "Leave site?": a page holding unsaved changes asks before going (UnsavedChanges), once a real key
    // press (dialogKeyboardProblems) has given it user activation. Leaving is what the check wants, and
    // an unanswered prompt would stop every later navigation.
    if (message.method === "Page.javascriptDialogOpening" && message.params.type === "beforeunload") {
      ws.send(JSON.stringify({ id: ++nextId, method: "Page.handleJavaScriptDialog", params: { accept: true } }));
      return;
    }
    if (message.id) replies.get(message.id)?.(message);
    else listeners.filter((l) => l.method === message.method).forEach((l) => l.resolve());
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      replies.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
  const nextEvent = (method) => new Promise((resolve) => listeners.push({ method, resolve }));
  return {
    send,
    nextEvent,
    close: () => {
      ws.close();
      return close();
    },
  };
}

/**
 * Follows the header's link named `label` as a job seeker would at the current width: the pill, or
 * in the menu that holds it (the three lines on a phone, the avatar on a wide screen).
 * True once it was clicked; false while nothing matches yet (the page is still hydrating).
 */
function followHeaderLinkExpression(label) {
  return `(async () => {
    const hydrated = (el) => el && Object.keys(el).some((key) => key.startsWith("__reactProps$"));
    const named = (els) => [...els].find((el) => el.checkVisibility() && el.textContent.trim() === ${JSON.stringify(label)});
    // Until the menu shows the link, not a fixed time.
    const shown = async () => {
      for (let waited = 0; waited < ${REACTION_TIMEOUT_MS}; waited += 50) {
        const found = named(document.querySelectorAll("[role=dialog] a, [role=menu] a"));
        if (found) return found;
        await new Promise((r) => setTimeout(r, 50));
      }
    };
    let link = named(document.querySelectorAll("header nav a"));
    if (!link) {
      // The header's menu, not its + Add, which opens a menu too.
      const trigger = [...document.querySelectorAll('header button[aria-expanded]:not([aria-label="Add"])')].find((el) =>
        el.checkVisibility(),
      );
      if (!hydrated(trigger)) return false;
      // A Radix menu opens on pointerdown and ignores the click; a dialog's trigger opens on the click.
      trigger.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" }));
      trigger.click();
      link = await shown();
    }
    if (!hydrated(link)) return false;
    link.click();
    return true;
  })()`;
}

/**
 * Following the header's links from a page scrolled to its foot: each page must open at
 * its top. `tour` is the labels to follow in turn, from the page open now; a page Next.js kept from
 * an earlier visit (<Activity>) is scrolled by its router, which `scroll-behavior: smooth` sent to
 * the footer. Returns one line per page that didn't open at its top.
 */
export async function navigationScrollProblems(chrome, tour) {
  const problems = [];
  for (const label of tour) {
    const before = await chrome.send("Runtime.evaluate", {
      returnByValue: true,
      // cspell:disable-next-line -- "behavior" is the DOM API's own name.
      expression: `(() => { scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }); return location.pathname; })()`,
    });
    const expression = followHeaderLinkExpression(label);
    let clicked = false;
    for (let waited = 0; !clicked && waited < PAGE_TEXT_TIMEOUT_MS; waited += 250) {
      clicked = (await chrome.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;
      if (!clicked) await sleep(250);
    }
    if (!clicked) {
      problems.push(`no header link named "${label}" on ${before.result.value}`);
      break;
    }
    let path = before.result.value;
    for (let waited = 0; path === before.result.value && waited < PAGE_TEXT_TIMEOUT_MS; waited += 250) {
      await sleep(250);
      path = (await chrome.send("Runtime.evaluate", { expression: "location.pathname", returnByValue: true })).result.value;
    }
    await settled(chrome);
    await stillPage(chrome);
    // A smooth scroll isn't an animation stillPage waits for, so wait until scrollY holds still.
    const { result } = await chrome.send("Runtime.evaluate", {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        let last = -1;
        for (let i = 0; i < 20 && Math.round(scrollY) !== last; i++) {
          last = Math.round(scrollY);
          await new Promise((r) => setTimeout(r, 250));
        }
        return Math.round(scrollY);
      })()`,
    });
    if (result.value !== 0)
      problems.push(`following "${label}" from ${before.result.value} opened ${path} scrolled ${result.value}px down, not at its top`);
  }
  return problems;
}
