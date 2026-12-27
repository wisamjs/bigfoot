import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { demoActions } from "@/features/demo/demo-actions/demo-actions";
import { SHARE_LINKS_MAX } from "@/lib/account";
import { addShareLink } from "@/lib/demo-changes";
import { changeDemo, demoSnapshot, forgetDemo } from "@/lib/demo-store";

/** A browser with working local storage, so every change is saved. */
function browser() {
  const items = new Map<string, string>();
  vi.stubGlobal("window", {
    localStorage: { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => items.set(key, value) },
    addEventListener: () => {},
    removeEventListener: () => {},
  });
}

const go = vi.fn<(href: string) => Promise<void>>(async () => {});
const actions = demoActions(go);
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};
const data = () => demoSnapshot().data;
const app = (id: string) => data().applications.find((a) => a.id === id)!;

beforeEach(() => {
  forgetDemo();
  browser();
  go.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("the Demo's applications and postings (BIG-216)", () => {
  it("adds an application and a posting, after the same checks as Bigfoot's", async () => {
    const added = await actions.createApplicationAction({ company: "Acme", title: "Engineer", applied_on: "2026-11-10" });
    expect(added.ok && "id" in added && app(added.id).company).toBe("Acme");
    expect(await actions.createApplicationAction({ company: "", title: "Engineer", applied_on: "2026-11-10" })).toMatchObject({
      ok: false,
      fieldErrors: { company: expect.any(String) },
    });
    const posting = await actions.createPostingAction({ company: "Acme", title: "Designer" });
    expect(posting.ok && "id" in posting && data().postings.some((p) => p.id === posting.id)).toBe(true);
  });

  it("adds from a posting link with a made-up company and title, unless they're typed", async () => {
    const link = "https://jobs.ashbyhq.com/northwind/product-designer";
    expect(await actions.createApplicationFromLinkAction({ posting_url: link, applied_on: "2026-11-10", source: "posting" })).toMatchObject(
      {
        ok: true,
        company: "Northwind",
        title: "Product Designer",
      },
    );
    expect(await actions.createPostingFromLinkAction({ posting_url: link, company: " Typed Co " })).toMatchObject({
      company: "Typed Co",
      title: "Product Designer",
    });
    expect(await actions.createPostingFromLinkAction({ posting_url: "" })).toMatchObject({ ok: false });
  });

  it("changes a posting, marks one applied, and opens the application when asked", async () => {
    expect(await actions.updatePostingAction("demo-posting-1", { salary: "$140k" })).toEqual({ ok: true });
    expect(data().postings[0].salary).toBe("$140k");
    expect(await actions.markAppliedAction("demo-posting-1", "2026-11-09")).toEqual({ ok: true });
    expect(app("demo-posting-1").applied_on).toBe("2026-11-09");
    expect(await actions.markAppliedAndOpenAction("demo-posting-2", "2026-11-10")).toEqual({ ok: true });
    expect(go).toHaveBeenCalledWith("/demo/applications/demo-posting-2");
    expect(await actions.markAppliedAction("demo-posting-3", "not a day")).toMatchObject({ ok: false });
  });

  it("leaves a deleted posting's or application's page before deleting it", async () => {
    go.mockImplementationOnce(async () => {
      expect(data().postings.some((p) => p.id === "demo-posting-1")).toBe(true);
    });
    await actions.deletePostingAction("demo-posting-1");
    expect(go).toHaveBeenCalledWith("/demo/postings");
    expect(data().postings.some((p) => p.id === "demo-posting-1")).toBe(false);
    await actions.deleteApplicationAction("demo-application-01");
    expect(go).toHaveBeenLastCalledWith("/demo/home");
    expect(data().applications.some((a) => a.id === "demo-application-01")).toBe(false);
  });

  it("changes an application", async () => {
    expect(await actions.updateApplicationAction("demo-application-05", { salary: "$150k" })).toEqual({ ok: true });
    expect(app("demo-application-05").salary).toBe("$150k");
  });
});

describe("the Demo's interviews (BIG-216)", () => {
  const fields = {
    category: "technical" as const,
    title: "Coding interview",
    at: "2026-11-12T15:00:00.000Z",
    cancelled: false,
    what_they_asked: null,
    how_it_went: null,
    takeaway: null,
    prep_notes: null,
    participants: [{ role: "Engineer", name: null }],
  };

  it("adds, changes, and deletes an interview, leaving its page first", async () => {
    expect(await actions.createInterviewAction("demo-application-05", fields)).toEqual({ ok: true });
    const added = app("demo-application-05").interviews.at(-1)!;
    expect(added.title).toBe("Coding interview");
    expect(await actions.updateInterviewAction("demo-application-05", added.id, { title: "Pairing" })).toEqual({ ok: true });
    expect(app("demo-application-05").interviews.at(-1)!.title).toBe("Pairing");
    await actions.deleteInterviewAndLeaveAction("demo-application-05", added.id);
    expect(go).toHaveBeenCalledWith(expect.stringMatching(/^\/demo\/applications\/demo-application-05/));
    expect(app("demo-application-05").interviews).toHaveLength(0);
  });

  it("refuses an interview with no one to meet", async () => {
    expect(await actions.createInterviewAction("demo-application-05", { ...fields, participants: [] })).toMatchObject({ ok: false });
  });
});

describe("the Demo's access tokens and share links (BIG-216)", () => {
  it("makes an access token shown once, starting demo_, and revokes one", async () => {
    const made = await actions.createAccessTokenAction({ error: null, created: null }, form({ name: "Laptop" }));
    expect(made.created?.token).toMatch(/^demo_[\w-]{32}$/);
    expect(data().accessTokens[0]).not.toHaveProperty("token");
    expect((await actions.createAccessTokenAction({ error: null, created: null }, form({ name: "" }))).nameError).toBeTruthy();
    await actions.revokeAccessTokenAction("demo-token-1");
    expect(data().accessTokens.map((t) => t.id)).not.toContain("demo-token-1");
  });

  it("makes, renews, gives a new passcode to, and stops a share link", async () => {
    const made = await actions.createShareLinkAction({ error: null, created: null }, form({ label: "Mom", passcode: "river-stone-42" }));
    expect(made.created).toMatchObject({ label: "Mom", passcode: "river-stone-42" });
    const id = made.created!.id;
    const renewed = await actions.renewShareLinkAction(id);
    expect(renewed.ok && renewed.link).not.toHaveProperty("passcode");
    expect(await actions.changePasscodeAction(id, "new-passcode-77")).toMatchObject({ ok: true, link: { passcode: "new-passcode-77" } });
    expect(await actions.changePasscodeAction(id, "")).toMatchObject({ ok: false });
    await actions.stopSharingAction(id);
    expect(data().shareLinks.map((l) => l.id)).toEqual(["demoFamily"]);
  });

  it("checks a share link's label and passcode, and how many there are", async () => {
    expect(await actions.createShareLinkAction({ error: null, created: null }, form({ label: "", passcode: "" }))).toMatchObject({
      labelError: expect.any(String),
      passcodeError: expect.any(String),
    });
    changeDemo((d, make) => ({
      ...d,
      shareLinks: Array.from({ length: SHARE_LINKS_MAX }, (_, i) => addShareLink(`Link ${i}`, "river-stone-42", make)),
    }));
    expect(
      (await actions.createShareLinkAction({ error: null, created: null }, form({ label: "One more", passcode: "river-stone-42" }))).error,
    ).toMatch(/up to/);
  });

  it("opens a share link with its passcode, and Lock asks for it again", async () => {
    expect(await actions.openJourneyAction("demoFamily", { status: "idle" }, form({ passcode: "wrong" }))).toEqual({ status: "wrong" });
    expect(await actions.openJourneyAction("gone567890", { status: "idle" }, form({}))).toEqual({ status: "wrong" });
    expect(await actions.openJourneyAction("demoFamily", { status: "idle" }, form({ passcode: "maple-syrup-trail" }))).toEqual({
      status: "idle",
    });
    expect(data().opened).toHaveProperty("demoFamily");
    await actions.lockAction("demoFamily");
    expect(data().opened).toEqual({});
  });
});

describe("leaving the Demo (BIG-216)", () => {
  it("deletes the account only once DELETE is typed, then goes to the landing page and resets the Demo", async () => {
    await actions.deleteApplicationAction("demo-application-01");
    expect(await actions.deleteAccountAction({ error: null }, form({ confirmation: "delete" }))).toEqual({
      error: "Type DELETE to confirm.",
    });
    expect(await actions.deleteAccountAction({ error: null }, form({ confirmation: " DELETE " }))).toEqual({ error: null });
    expect(go).toHaveBeenLastCalledWith("/");
    expect(app("demo-application-01")).toBeDefined();
  });

  it("signs out to the landing page, keeping the data", async () => {
    await actions.deleteApplicationAction("demo-application-01");
    await actions.signOutAction();
    expect(go).toHaveBeenLastCalledWith("/");
    expect(data().applications.some((a) => a.id === "demo-application-01")).toBe(false);
  });
});
