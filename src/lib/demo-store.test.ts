import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NOW } from "@/test/clock";
import { addAccessToken, type Maker } from "@/lib/demo-changes";
import { DEMO_VERSION, demoData } from "@/lib/demo-data";
import { changeDemo, DEMO_STORAGE_KEY, demoSnapshot, forgetDemo, parseStored, resetDemo, subscribeDemo, upToDate } from "@/lib/demo-store";

const make: Maker = { now: NOW, id: () => "n1", secret: (length) => "x".repeat(length) };

/** A browser whose local storage holds `items`, or throws on every use when `blocked`. */
function browser({ blocked = false, full = false } = {}) {
  const items = new Map<string, string>();
  const handlers = new Set<(event: { key: string }) => void>();
  const localStorage = {
    getItem: (key: string) => {
      if (blocked) throw new Error("SecurityError");
      return items.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      if (blocked || full) throw new Error("QuotaExceededError");
      items.set(key, value);
    },
  };
  vi.stubGlobal("window", {
    get localStorage() {
      if (blocked) throw new Error("SecurityError");
      return localStorage;
    },
    addEventListener: (_: string, handler: (event: { key: string }) => void) => handlers.add(handler),
    removeEventListener: (_: string, handler: (event: { key: string }) => void) => handlers.delete(handler),
  });
  return { items, fire: (key: string) => handlers.forEach((handler) => handler({ key })), handlers };
}

beforeEach(() => forgetDemo());
afterEach(() => vi.unstubAllGlobals());

describe("the Demo's store (BIG-216)", () => {
  it("makes fresh data on a first visit and keeps it in one versioned key", () => {
    const { items } = browser();
    const snapshot = demoSnapshot();
    expect(snapshot.persistent).toBe(true);
    expect(JSON.parse(items.get(DEMO_STORAGE_KEY)!)).toMatchObject({ version: DEMO_VERSION, madeOn: "2026-11-10" });
    expect(demoSnapshot()).toBe(snapshot);
  });

  it("reads what a visit saved, moved forward by the days since", () => {
    const { items } = browser();
    items.set(DEMO_STORAGE_KEY, JSON.stringify(demoData(new Date(2026, 10, 8, 12))));
    expect(demoSnapshot().data.madeOn).toBe("2026-11-10");
  });

  it("saves a change and tells every page showing the Demo, until it stops listening", () => {
    const { items } = browser();
    const listener = vi.fn();
    const stop = subscribeDemo(listener);
    changeDemo((data, m) => ({ ...data, accessTokens: [...data.accessTokens, addAccessToken("Laptop", m)] }), make);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(JSON.parse(items.get(DEMO_STORAGE_KEY)!).accessTokens).toHaveLength(3);
    stop();
    resetDemo(NOW);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(demoSnapshot().data.accessTokens).toHaveLength(2);
  });

  it("follows another tab's change to the Demo, and ignores other keys", () => {
    const { items, fire } = browser();
    const listener = vi.fn();
    subscribeDemo(listener);
    demoSnapshot();
    items.set(DEMO_STORAGE_KEY, JSON.stringify({ ...demoData(NOW), postings: [] }));
    fire("something-else");
    expect(listener).not.toHaveBeenCalled();
    fire(DEMO_STORAGE_KEY);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(demoSnapshot().data.postings).toEqual([]);
  });

  it("works for the visit when local storage is blocked, and says changes won't be kept", () => {
    browser({ blocked: true });
    expect(demoSnapshot().persistent).toBe(false);
    changeDemo((data) => ({ ...data, postings: [] }), make);
    expect(demoSnapshot()).toMatchObject({ persistent: false, data: { postings: [] } });
  });

  it("works for the visit when local storage is full, or missing", () => {
    browser({ full: true });
    expect(demoSnapshot().persistent).toBe(false);
    forgetDemo();
    vi.stubGlobal("window", { localStorage: null });
    expect(demoSnapshot().persistent).toBe(false);
  });

  it("puts back fresh data on Reset Demo", () => {
    browser();
    changeDemo((data) => ({ ...data, applications: [] }), make);
    resetDemo();
    expect(demoSnapshot().data.applications.length).toBeGreaterThan(0);
  });
});

describe("parseStored (BIG-216)", () => {
  it("takes only this version's whole data", () => {
    const data = demoData(NOW);
    expect(parseStored(JSON.stringify(data))).toEqual(data);
    expect(parseStored(null)).toBeNull();
    expect(parseStored("{not json")).toBeNull();
    expect(parseStored("null")).toBeNull();
    expect(parseStored(JSON.stringify({ ...data, version: 0 }))).toBeNull();
    expect(parseStored(JSON.stringify({ ...data, applications: "none" }))).toBeNull();
  });
});

describe("upToDate (BIG-216)", () => {
  it("leaves data made today as it is", () => {
    const data = demoData(NOW);
    expect(upToDate(data, NOW)).toBe(data);
  });
});
