import { describe, expect, it } from "vitest";
import { LOCKED_MESSAGE, viewerCopy, type JourneyApplication, type ScheduledJourneyInterview } from "@/lib/journey";
import { journeyNext, journeyStatus, monthName, passcodeError, progressLabel } from "@/features/journey/journey-text/journey-text";

// Local times: the tests check the viewer's own day, whatever time zone they run in.
const NOW = new Date(2026, 10, 25, 9, 0); // Wed, Nov 25
const on = (day: number, hour = 14) => new Date(2026, 10, day, hour).toISOString();

function interview(at: string, title = "Technical"): ScheduledJourneyInterview {
  return { category: "technical", title, at, completed: new Date(at) <= NOW };
}

function app(fields: Partial<JourneyApplication> = {}): JourneyApplication {
  return {
    company: "Acme",
    company_number: 1,
    title: "Engineer",
    applied_on: "2026-11-02",
    offer: false,
    is_waiting: false,
    waiting_since: null,
    interviews: [],
    ...fields,
  };
}

describe("progressLabel", () => {
  it("names the Offer and Interviewing groups", () => {
    expect(progressLabel(app(), "offer", NOW)).toBe("Offer");
    expect(progressLabel(app(), "scheduled", NOW)).toBe("Interviewing");
    expect(progressLabel(app(), "unscheduled", NOW)).toBe("Next round · date TBD");
  });

  it("counts the days waiting, in the singular for one, and none without a date", () => {
    expect(progressLabel(app({ waiting_since: "2026-11-12" }), "waiting", NOW)).toBe("Waiting · 13 days");
    expect(progressLabel(app({ waiting_since: "2026-11-24" }), "waiting", NOW)).toBe("Waiting · 1 day");
    expect(progressLabel(app(), "waiting", NOW)).toBe("Waiting");
  });

  it("labels an Applied application with its days since applying, today on the first (BIG-364)", () => {
    expect(progressLabel(app({ waiting_since: "2026-11-18" }), "applied", NOW)).toBe("Applied · 7 days");
    expect(progressLabel(app({ waiting_since: "2026-11-25" }), "applied", NOW)).toBe("Applied · today");
    expect(progressLabel(app(), "applied", NOW)).toBe("Applied");
  });
});

describe("journeyStatus", () => {
  it("is Closed for an Offer, so its strip is marked as the applications list marks an Offer's, and Active otherwise", () => {
    expect(journeyStatus(app({ offer: true }))).toBe("closed");
    expect(journeyStatus(app())).toBe("active");
  });
});

describe("journeyNext", () => {
  it("is Thinking it over for an Offer, with nothing ahead listed", () => {
    expect(journeyNext(app({ offer: true, interviews: [interview(on(27))] }))).toEqual({ upcoming: [], empty: "Thinking it over" });
  });

  it("is Nothing booked yet with no interview ahead", () => {
    expect(journeyNext(app({ interviews: [interview(on(20))] }))).toEqual({ upcoming: [], empty: "Nothing booked yet" });
  });

  it("lists the interviews ahead, Scheduled ones first, then Unscheduled ones", () => {
    const tbd = { category: "people_management" as const, title: "Leadership", at: null, completed: false };
    const panel = interview(on(27), "Panel");
    expect(journeyNext(app({ interviews: [interview(on(20)), panel, tbd] })).upcoming).toEqual([panel, tbd]);
  });
});

describe("passcodeError", () => {
  it("says nothing before a try", () => {
    expect(passcodeError("idle", false, "Wisam Zaghal")).toBeUndefined();
  });

  it("says the link is locked, on load or by this try, before anything else", () => {
    expect(passcodeError("idle", true, "Wisam Zaghal")).toBe(LOCKED_MESSAGE);
    expect(passcodeError("locked", false, "Wisam Zaghal")).toBe(LOCKED_MESSAGE);
    expect(passcodeError("wrong", true, "Wisam Zaghal")).toBe(LOCKED_MESSAGE);
  });

  it("says a wrong passcode in the job seeker's words, and a server that couldn't be reached", () => {
    expect(passcodeError("wrong", false, "Wisam Zaghal")).toBe(viewerCopy("Wisam Zaghal").wrongPasscode);
    expect(passcodeError("error", false, null)).toBe("Couldn’t reach Bigfoot’s server. Try again.");
  });

  it("says to wait when a try was turned away before it reached the server (BIG-19)", () => {
    expect(passcodeError("busy", false, "Wisam Zaghal")).toBe("Too many tries from this network. Wait a minute and try again.");
  });
});

describe("monthName", () => {
  it("names the month and its count, this month so far", () => {
    expect(monthName({ start: new Date(2026, 9, 1), count: 7, current: false })).toBe("October: 7 interviews");
    expect(monthName({ start: new Date(2026, 10, 1), count: 1, current: true })).toBe("November so far: 1 interview");
  });
});
