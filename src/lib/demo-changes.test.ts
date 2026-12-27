import { describe, expect, it } from "vitest";
import { NOW } from "@/test/clock";
import {
  addAccessToken,
  addApplication,
  addInterview,
  addPosting,
  addShareLink,
  browserMaker,
  changeApplication,
  changeInterview,
  changePasscode,
  changePosting,
  guessFromLink,
  lockShareLink,
  markApplied,
  openShareLink,
  removeAccessToken,
  removeApplication,
  removeInterview,
  removePosting,
  removeShareLink,
  renewShareLink,
  type Maker,
} from "@/lib/demo-changes";
import { demoData, type DemoData } from "@/lib/demo-data";

/** Ids n1, n2, …, secrets of x, at NOW. */
function maker(): Maker {
  let n = 0;
  return { now: NOW, id: () => `n${++n}`, secret: (length) => "x".repeat(length) };
}

const STAMP = NOW.toISOString();
const data = (): DemoData => demoData(NOW);
const app = (d: DemoData, id: string) => d.applications.find((a) => a.id === id)!;

describe("browserMaker (BIG-216)", () => {
  it("makes random ids and URL-safe secrets of the length asked for", () => {
    const make = browserMaker();
    expect(make.id()).not.toBe(make.id());
    expect(make.secret(32)).toMatch(/^[\w-]{32}$/);
    expect(make.now).toEqual(NOW);
  });
});

describe("applications and postings in the Demo (BIG-216)", () => {
  it("adds an Active application, Waiting since it was applied, from Applied to the posting unless another Source is given", () => {
    const added = addApplication({ company: "Acme", title: "Engineer", applied_on: "2026-11-10" }, maker());
    expect(added).toMatchObject({
      id: "n1",
      status: "active",
      source: "posting",
      is_waiting: true,
      waiting_since: "2026-11-10",
      created_at: STAMP,
    });
    expect(addApplication({ company: "Acme", title: "Engineer", applied_on: "2026-11-10", source: "referral" }, maker()).source).toBe(
      "referral",
    );
  });

  it("saves a posting, with its link when there is one", () => {
    expect(addPosting({ company: "Acme", title: "Engineer" }, maker())).toMatchObject({ id: "n1", posting_url: null, created_at: STAMP });
    expect(addPosting({ company: "Acme", title: "Engineer", posting_url: "https://x.example" }, maker()).posting_url).toBe(
      "https://x.example",
    );
  });

  it("changes a posting, clearing its office days when it stops being Hybrid", () => {
    const d = data();
    const hybrid = changePosting(d, "demo-posting-1", { location: "hybrid", office_days: 3 }, maker());
    expect(hybrid.postings[0]).toMatchObject({ location: "hybrid", office_days: 3, updated_at: STAMP });
    expect(changePosting(hybrid, "demo-posting-1", { location: "remote" }, maker()).postings[0]).toMatchObject({
      location: "remote",
      office_days: null,
    });
    expect(changePosting(d, "demo-posting-1", { salary: "$1" }, maker()).postings[1]).toBe(d.postings[1]);
  });

  it("marks a posting applied: an application with its id, details, and save date, and no longer a posting", () => {
    const d = data();
    const posting = d.postings[0];
    const after = markApplied(d, posting.id, "2026-11-09", maker());
    expect(after.postings.map((p) => p.id)).not.toContain(posting.id);
    expect(app(after, posting.id)).toMatchObject({
      company: posting.company,
      posting_url: posting.posting_url,
      applied_on: "2026-11-09",
      created_at: posting.created_at,
      status: "active",
    });
    expect(markApplied(d, "gone", "2026-11-09", maker())).toBe(d);
  });

  it("deletes a posting and an application", () => {
    const d = data();
    expect(removePosting(d, "demo-posting-1").postings).toHaveLength(d.postings.length - 1);
    expect(removeApplication(d, "demo-application-01").applications.map((a) => a.id)).not.toContain("demo-application-01");
  });
});

describe("changeApplication (BIG-216)", () => {
  it("changes an application's fields and when it changed", () => {
    const after = changeApplication(data(), "demo-application-05", { salary: "$150k" }, maker());
    expect(app(after, "demo-application-05")).toMatchObject({ salary: "$150k", updated_at: STAMP });
  });

  it("closes it today, Cancelling an interview still ahead that no answer covers, as the API does", () => {
    const d = data();
    const larchmont = app(d, "demo-application-01");
    const [done, , ahead, unscheduled] = larchmont.interviews;
    const after = app(
      changeApplication(
        d,
        larchmont.id,
        { status: "closed", outcome: "no_offer", cause: "withdrawn", interviews: [{ id: done.id, at: done.at! }] },
        maker(),
      ),
      larchmont.id,
    );
    expect(after).toMatchObject({ status: "closed", closed_on: "2026-11-10", cause: "withdrawn" });
    expect(after.interviews.find((i) => i.id === ahead.id)!.cancelled).toBe(true);
    expect(after.interviews.find((i) => i.id === unscheduled.id)!.cancelled).toBe(true);
    expect(after.interviews.find((i) => i.id === done.id)).toMatchObject({ at: done.at, cancelled: false });
  });

  it("closes with an answer that Cancels an interview, or a closed date sent with it", () => {
    const d = data();
    const larchmont = app(d, "demo-application-01");
    const first = larchmont.interviews[0];
    const after = app(
      changeApplication(
        d,
        larchmont.id,
        { status: "closed", outcome: "no_offer", cause: null, closed_on: "2026-11-01", interviews: [{ id: first.id, cancelled: true }] },
        maker(),
      ),
      larchmont.id,
    );
    expect(after.closed_on).toBe("2026-11-01");
    expect(after.interviews[0].cancelled).toBe(true);
  });

  it("leaves the closed date empty when closing an application applied after today", () => {
    const d = changeApplication(data(), "demo-application-05", { applied_on: "2026-12-01" }, maker());
    expect(
      app(
        changeApplication(d, "demo-application-05", { status: "closed", outcome: "no_offer", cause: null }, maker()),
        "demo-application-05",
      ).closed_on,
    ).toBeNull();
  });

  it("reopens a closed application, clearing its outcome, cause, closed date, and outcome note", () => {
    const d = data();
    const closed = d.applications.find((a) => a.outcome_note && a.status === "closed")!;
    expect(app(changeApplication(d, closed.id, { status: "active" }, maker()), closed.id)).toMatchObject({
      status: "active",
      outcome: null,
      cause: null,
      closed_on: null,
      outcome_note: null,
    });
  });

  it("changes a closed application's note without reopening it or touching its interviews", () => {
    const d = data();
    const closed = d.applications.find((a) => a.status === "closed")!;
    const after = app(changeApplication(d, closed.id, { status: "closed", outcome_note: "Noted." }, maker()), closed.id);
    expect(after).toMatchObject({ status: "closed", closed_on: closed.closed_on, outcome_note: "Noted." });
    expect(after.interviews).toBe(closed.interviews);
  });
});

describe("interviews in the Demo (BIG-216)", () => {
  const fields = {
    category: "technical" as const,
    title: "Coding interview",
    at: "2026-11-12T15:00:00.000Z",
    cancelled: false,
    what_they_asked: null,
    how_it_went: null,
    takeaway: null,
    prep_notes: null,
    participants: [{ role: "Engineer", name: "Sam" }],
  };

  it("adds an interview, giving each person an id", () => {
    const after = app(addInterview(data(), "demo-application-05", fields, maker()), "demo-application-05");
    expect(after.interviews.at(-1)).toMatchObject({
      id: "n1",
      application_id: "demo-application-05",
      at: fields.at,
      participants: [{ id: "n2", role: "Engineer", name: "Sam" }],
      created_at: STAMP,
    });
  });

  it("adds a Date TBD interview with no date, and one with only some fields as a recruiter interview", () => {
    expect(
      app(addInterview(data(), "demo-application-05", { ...fields, noDate: true }, maker()), "demo-application-05").interviews.at(-1)!.at,
    ).toBeNull();
    expect(
      app(addInterview(data(), "demo-application-05", { title: "Chat" }, maker()), "demo-application-05").interviews.at(-1),
    ).toMatchObject({
      category: "recruiter",
      participants: [],
    });
  });

  it("changes an interview, keeping a person's id", () => {
    const d = data();
    const interview = app(d, "demo-application-01").interviews[0];
    const person = interview.participants[0];
    const after = changeInterview(
      d,
      "demo-application-01",
      interview.id,
      { takeaway: "Breathe.", participants: [{ ...person, name: "Pat" }] },
      maker(),
    );
    expect(app(after, "demo-application-01").interviews[0]).toMatchObject({
      takeaway: "Breathe.",
      participants: [{ id: person.id, name: "Pat" }],
      updated_at: STAMP,
    });
    expect(app(after, "demo-application-01").interviews[1]).toBe(app(d, "demo-application-01").interviews[1]);
  });

  it("deletes an interview", () => {
    const d = data();
    const [first] = app(d, "demo-application-01").interviews;
    expect(app(removeInterview(d, "demo-application-01", first.id), "demo-application-01").interviews.map((i) => i.id)).not.toContain(
      first.id,
    );
  });
});

describe("access tokens and share links in the Demo (BIG-216)", () => {
  it("makes an access token whose secret starts demo_, which the API refuses, for a year", () => {
    expect(addAccessToken("Laptop", maker())).toEqual({
      id: "n1",
      name: "Laptop",
      created_at: STAMP,
      last_used_at: null,
      expires_at: new Date(NOW.getTime() + 365 * 86_400_000).toISOString(),
      expired: false,
      token: `demo_${"x".repeat(32)}`,
    });
    expect(removeAccessToken(data(), "demo-token-1").accessTokens.map((t) => t.id)).toEqual(["demo-token-2"]);
  });

  it("makes a share link for 7 days, with its passcode kept in this browser", () => {
    expect(addShareLink("Mom", "river-stone", maker())).toEqual({
      id: "xxxxxxxxxx",
      label: "Mom",
      created_at: STAMP,
      passcode_set_at: STAMP,
      expires_at: new Date(NOW.getTime() + 7 * 86_400_000).toISOString(),
      last_opened_at: null,
      expired: false,
      passcode: "river-stone",
    });
  });

  it("renews a share link for 7 days from now, and a new passcode dates it now", () => {
    const d = { ...data(), shareLinks: [...data().shareLinks, addShareLink("Mom", "a", maker())] };
    const renewed = renewShareLink(d, "demoFamily", maker());
    expect(renewed.shareLinks[0].expires_at).toBe(new Date(NOW.getTime() + 7 * 86_400_000).toISOString());
    expect(renewed.shareLinks[1]).toBe(d.shareLinks[1]);
    expect(changePasscode(d, "demoFamily", "new-one", maker()).shareLinks[0]).toMatchObject({
      passcode: "new-one",
      passcode_set_at: STAMP,
    });
  });

  it("opens a share link in this browser, counting a view, and Lock or Stop sharing closes it", () => {
    const d = data();
    const opened = openShareLink(d, "demoFamily", maker());
    expect(opened.opened).toEqual({ demoFamily: d.shareLinks[0].passcode_set_at });
    expect(opened.shareLinks[0].last_opened_at).toBe(STAMP);
    expect(openShareLink(d, "gone", maker())).toBe(d);
    expect(lockShareLink(opened, "demoFamily").opened).toEqual({});
    const stopped = removeShareLink(opened, "demoFamily");
    expect(stopped.shareLinks).toEqual([]);
    expect(stopped.opened).toEqual({});
  });
});

describe("guessFromLink (BIG-216)", () => {
  it.each([
    ["https://jobs.ashbyhq.com/northwind/product-designer", { company: "Northwind", title: "Product Designer" }],
    ["https://boards.greenhouse.io/blue-harbour/jobs/123", { company: "Blue Harbour", title: "Software Engineer" }],
    ["https://jobs.lever.co/acme/abc123/senior-data-engineer", { company: "Acme", title: "Senior Data Engineer" }],
    ["https://www.maplewood.example/careers/staff-engineer", { company: "Maplewood", title: "Staff Engineer" }],
    ["https://careers.example.com/jobs/42", { company: "Example", title: "Software Engineer" }],
    ["not a link", { company: "Example Company", title: "Software Engineer" }],
    ["https://jobs.ashbyhq.com/", { company: "Example Company", title: "Software Engineer" }],
  ])("reads %s as a made-up posting, fetching nothing", (url, posting) => {
    expect(guessFromLink(url)).toEqual(posting);
  });
});
