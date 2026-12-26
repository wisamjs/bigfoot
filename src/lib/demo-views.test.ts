import { describe, expect, it } from "vitest";
import { NOW } from "@/test/clock";
import { application, interview } from "@/test/applications";
import { applicationsCsv } from "@/lib/data-export";
import { openShareLink, type Maker } from "@/lib/demo-changes";
import { DEMO_USER, demoData } from "@/lib/demo-data";
import { demoExport, demoJourney, demoSharedPage, demoView, deriveApplication, listedLink } from "@/lib/demo-views";

const make: Maker = { now: NOW, id: () => "n1", secret: (length) => "x".repeat(length) };

describe("deriveApplication (BIG-216)", () => {
  it("works out each interview's completed, and Waiting since the latest completed one, as the API does", () => {
    const app = deriveApplication(
      application("a", {
        applied_on: "2026-11-01",
        interviews: [
          interview("later", { at: "2026-11-09T15:00:00Z", completed: false }),
          interview("first", { at: "2026-11-03T15:00:00Z", completed: false }),
          interview("off", { at: "2026-11-20T15:00:00Z", cancelled: true }),
        ],
      }),
      NOW,
    );
    expect(app.interviews.map((i) => [i.id, i.completed])).toEqual([
      ["first", true],
      ["later", true],
      ["off", false],
    ]);
    expect(app).toMatchObject({ is_waiting: true, waiting_since: "2026-11-09T15:00:00Z" });
  });

  it("isn't Waiting with an interview ahead, or once Closed; with no interviews it waits since applying", () => {
    const ahead = interview("ahead", { at: "2026-11-12T15:00:00Z" });
    expect(deriveApplication(application("a", { interviews: [ahead] }), NOW)).toMatchObject({ is_waiting: false, waiting_since: null });
    expect(deriveApplication(application("a", { status: "closed", interviews: [] }), NOW).is_waiting).toBe(false);
    expect(deriveApplication(application("a", { applied_on: "2026-11-02", interviews: [] }), NOW).waiting_since).toBe("2026-11-02");
  });
});

describe("demoView (BIG-216)", () => {
  it("lists applications oldest first, and works out which tokens and links have expired", () => {
    const data = demoData(NOW);
    const expired = { ...data, accessTokens: [{ ...data.accessTokens[0], expires_at: "2026-11-01T00:00:00Z" }] };
    const view = demoView(expired, NOW);
    const applied = view.applications.map((a) => a.applied_on);
    expect(applied).toEqual(applied.toSorted());
    expect(view.accessTokens[0].expired).toBe(true);
    expect(view.postings).toBe(data.postings);
  });

  it("puts applications applied the same day in the order they were added, then by id", () => {
    const data = {
      ...demoData(NOW),
      applications: [application("b", { applied_on: "2026-11-01" }), application("a", { applied_on: "2026-11-01" })],
    };
    expect(demoView(data, NOW).applications.map((a) => a.id)).toEqual(["a", "b"]);
  });
});

describe("demoJourney (BIG-216)", () => {
  it("shows Active applications and Offers without Cancelled interviews, numbering companies in the order first applied to", () => {
    const apps = demoView(demoData(NOW), NOW).applications;
    const journey = demoJourney(apps, "Robin Park");
    expect(journey.shared_by).toBe("Robin Park");
    expect(journey.first_applied_on).toBe(apps[0].applied_on);
    expect(journey.applications.every((a) => a.interviews.every((i) => i.title))).toBe(true);
    expect(journey.applications.some((a) => a.offer && !a.is_waiting)).toBe(true);
    expect(journey.applications.map((a) => a.company)).not.toContain("Silverbirch");
    const numbers = journey.applications.map((a) => a.company_number);
    expect(new Set(numbers).size).toBe(numbers.length);
    expect(journey.other_completed_interviews.length).toBeGreaterThan(0);
    const ats = journey.other_completed_interviews.map((o) => o.at);
    expect(ats).toEqual(ats.toSorted((a, b) => Date.parse(a) - Date.parse(b)));
  });

  it("gives one company one number, and no first application when there are none", () => {
    const apps = [application("a", { company: "Acme" }), application("b", { company: " acme " })];
    expect(demoJourney(apps, null).applications.map((a) => a.company_number)).toEqual([1, 1]);
    expect(demoJourney([], null).first_applied_on).toBeNull();
  });

  it("waits since applying when nothing is completed yet", () => {
    const app = application("a", { applied_on: "2026-11-05", interviews: [] });
    expect(demoJourney([app], null).applications[0]).toMatchObject({ is_waiting: true, waiting_since: "2026-11-05" });
  });
});

describe("demoSharedPage (BIG-216)", () => {
  const data = demoData(NOW);
  const view = demoView(data, NOW);

  it("asks for the passcode until this browser opens the link, then shows Robin's journey", () => {
    expect(demoSharedPage(data, view, "demoFamily")).toEqual({ kind: "passcode", sharedBy: DEMO_USER.name, locked: false });
    const page = demoSharedPage(openShareLink(data, "demoFamily", make), view, "demoFamily");
    expect(page.kind).toBe("journey");
  });

  it("asks again after a new passcode, and says when the link has expired or isn't active", () => {
    const opened = { ...data, opened: { demoFamily: "2026-01-01T00:00:00Z" } };
    expect(demoSharedPage(opened, view, "demoFamily").kind).toBe("passcode");
    const expired = demoView({ ...data, shareLinks: [{ ...data.shareLinks[0], expires_at: "2026-11-01T00:00:00Z" }] }, NOW);
    expect(demoSharedPage(data, expired, "demoFamily")).toEqual({ kind: "expired", sharedBy: DEMO_USER.name });
    expect(demoSharedPage(data, view, "abcdefghij")).toEqual({ kind: "not_active" });
    expect(demoSharedPage(data, view, "../account")).toEqual({ kind: "not_active" });
  });
});

describe("demoExport (BIG-216)", () => {
  const data = demoData(NOW);
  const view = demoView(data, NOW);

  it("gives the CSV of every application, as the real export does", () => {
    const csv = demoExport(data, view, "csv", NOW);
    expect(csv).toBe(applicationsCsv(view.applications));
    expect(csv).toContain("Larchmont Labs");
  });

  it("gives the JSON of Robin's record, postings, applications, tokens, and share links, never a passcode", () => {
    const json = JSON.parse(demoExport(data, view, "json", NOW));
    expect(JSON.stringify(json)).not.toContain("maple-syrup-trail");
    expect(JSON.stringify(json)).toContain("robin@example.com");
    expect(JSON.stringify(json)).toContain("Weekly backup script");
    expect(listedLink(data.shareLinks[0])).not.toHaveProperty("passcode");
  });
});
