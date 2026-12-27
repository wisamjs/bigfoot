// The Demo's data in this browser (docs/adr/0015): one local storage key, read once, then kept in
// memory, saved after every change, and announced to the pages that show it. Without local storage
// (a private window, site data off, or full) the Demo still works, for this tab only.

import { calendarDaysBetween, parseDay } from "@/lib/applications";
import { browserMaker, type Maker } from "@/lib/demo-changes";
import { demoData, DEMO_VERSION, localDay, moveForward, type DemoData } from "@/lib/demo-data";
import { demoView, type DemoView } from "@/lib/demo-views";

/** The local storage key that holds the Demo's data. */
export const DEMO_STORAGE_KEY = "bigfoot:demo";

/** What a Demo page reads: the data, as stored and as its pages show it, and whether changes are kept. */
export type DemoSnapshot = { data: DemoData; view: DemoView; persistent: boolean };

let current: DemoSnapshot | null = null;
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Saves `data`; false when local storage is missing, blocked, or full. */
function save(data: DemoData): boolean {
  try {
    const store = storage();
    if (!store) return false;
    store.setItem(DEMO_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** The stored data when it is this version's, else null. */
export function parseStored(raw: string | null): DemoData | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<DemoData> | null;
    const whole = data?.version === DEMO_VERSION && typeof data.madeOn === "string" && Array.isArray(data.applications);
    return whole ? (data as DemoData) : null;
  } catch {
    return null;
  }
}

/** `data` moved forward by the days since it was made, so a later visit keeps its interviews ahead. */
export function upToDate(data: DemoData, now: Date): DemoData {
  const days = calendarDaysBetween(parseDay(data.madeOn), parseDay(localDay(now)));
  return days > 0 ? moveForward(data, days) : data;
}

function snapshot(data: DemoData, persistent: boolean, now: Date): DemoSnapshot {
  return { data, view: demoView(data, now), persistent };
}

function read(now: Date): DemoSnapshot {
  let raw: string | null = null;
  try {
    raw = storage()?.getItem(DEMO_STORAGE_KEY) ?? null;
  } catch {
    // Blocked: fresh data, kept for this tab.
  }
  const stored = parseStored(raw);
  const data = stored ? upToDate(stored, now) : demoData(now);
  return snapshot(data, save(data), now);
}

function announce() {
  for (const listener of listeners) listener();
}

/** The Demo as it stands, read from local storage the first time. */
export function demoSnapshot(): DemoSnapshot {
  current ??= read(new Date());
  return current;
}

/** Calls `listener` after every change, and when another tab changes the Demo. */
export function subscribeDemo(listener: () => void): () => void {
  listeners.add(listener);
  const fromAnotherTab = (event: StorageEvent) => {
    if (event.key !== DEMO_STORAGE_KEY) return;
    current = read(new Date());
    announce();
  };
  window.addEventListener("storage", fromAnotherTab);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", fromAnotherTab);
  };
}

/** Makes `change` to the Demo's data, saves it, and tells the pages. */
export function changeDemo(change: (data: DemoData, make: Maker) => DemoData, make: Maker = browserMaker()) {
  const data = change(demoSnapshot().data, make);
  current = snapshot(data, save(data), make.now);
  announce();
}

/** Puts back fresh made-up data. */
export function resetDemo(now = new Date()) {
  const data = demoData(now);
  current = snapshot(data, save(data), now);
  announce();
}

/** Forgets the data in memory, so the next read is from local storage again: for tests. */
export function forgetDemo() {
  current = null;
}
