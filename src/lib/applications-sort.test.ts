import { describe, expect, it } from "vitest";
import { application, interview } from "@/test/applications";
import { parseApplicationSort, sortApplications, type Application, type ApplicationSort, type ProgressFilter } from "@/lib/applications";

const done = (n: number) => interview(`closed-${n}`, { at: `2026-10-0${n}T15:00:00Z` });
const upcoming = (n: number, at: string) => interview(`next-${n}`, { at, completed: false });

/** Booked: its next interview is Round 3, on Dec 10. */
const round3 = application("round3", {
  company: "Round Three",
  is_waiting: false,
  waiting_since: null,
  interviews: [done(1), done(2), upcoming(3, "2026-12-10T15:00:00Z")],
});
/** Booked: Round 1, but sooner, on Dec 2. */
const round1 = application("round1", {
  company: "Round One",
  is_waiting: false,
  waiting_since: null,
  interviews: [upcoming(1, "2026-12-02T15:00:00Z")],
});
/** Booked: also Round 3, but sooner than round3, on Dec 5. */
const round3Sooner = application("round3-sooner", {
  company: "Another Round Three",
  is_waiting: false,
  waiting_since: null,
  interviews: [done(1), done(2), upcoming(3, "2026-12-05T15:00:00Z")],
});
/** Waiting after two interviews, since Oct 2. */
const waitingTwo = application("waiting-two", {
  company: "Éclair",
  location: "remote",
  waiting_since: "2026-10-02T15:00:00Z",
  interviews: [done(1), done(2)],
});
/** Applied, no interviews yet, on Sep 20. */
const appliedOld = application("applied-old", {
  company: "acme",
  location: "hybrid",
  office_days: 3,
  applied_on: "2026-09-20",
  waiting_since: "2026-09-20",
});
/** Applied, no interviews yet, on Nov 1: the newest. */
const appliedNew = application("applied-new", {
  company: "Birch",
  location: "in_office",
  applied_on: "2026-11-01",
  waiting_since: "2026-11-01",
});
const offer = application("offer", { company: "Zeta", status: "closed", outcome: "offer", is_waiting: false, waiting_since: null });
const rejected = application("rejected", {
  company: "Aardvark",
  location: "remote",
  status: "closed",
  outcome: "no_offer",
  cause: "rejected",
  is_waiting: false,
  waiting_since: null,
});

const all = [rejected, offer, appliedNew, appliedOld, waitingTwo, round1, round3, round3Sooner];

function order(sort: ApplicationSort, apps: Application[] = all, shown: ProgressFilter = "all") {
  return sortApplications(apps, { sort, shown }).map((row) => row.application.id);
}

describe("sortApplications", () => {
  it("sorts by progress by default: Offers first, the highest Round booked, the most interviews behind a Waiting one, then the newest Applied", () => {
    expect(sortApplications(all).map((row) => row.application.id)).toEqual([
      "offer",
      "round3-sooner", // Round 3, sooner than round3
      "round3",
      "round1",
      "waiting-two", // Waiting, after two interviews
      "applied-new", // Applied, newest first
      "applied-old",
    ]);
  });

  it("sorts Offers among themselves by company A–Z", () => {
    const offerAlpha = application("offer-alpha", {
      company: "Alpha",
      status: "closed",
      outcome: "offer",
      is_waiting: false,
      waiting_since: null,
    });
    expect(order("progress", [...all, offerAlpha]).slice(0, 3)).toEqual(["offer-alpha", "offer", "round3-sooner"]);
  });

  it("sorts by application: company A–Z, then role, ignoring case and accents", () => {
    const birchManager = application("birch-manager", { company: "birch", title: "Manager" });
    expect(order("application", [...all, birchManager])).toEqual([
      "applied-old", // acme
      "round3-sooner", // Another Round Three
      "applied-new", // Birch · Engineer
      "birch-manager", // birch · Manager
      "waiting-two", // Éclair sorts with E
      "round1",
      "round3",
      "offer",
    ]);
  });

  it("sorts by Next: the soonest interview first, then the longest wait, then Applied, then Offers", () => {
    expect(order("next")).toEqual(["round1", "round3-sooner", "round3", "waiting-two", "applied-old", "applied-new", "offer"]);
  });

  it("sorts by location A–Z, ties by company, with no location last", () => {
    expect(order("location")).toEqual([
      "applied-old", // Hybrid - 3x a week
      "applied-new", // In-office
      "waiting-two", // Remote
      "round3-sooner", // no location, by company
      "round1",
      "round3",
      "offer", // Zeta
    ]);
  });

  it("sorts the Closed applications in company order rather than arrival order", () => {
    const withdrawn = application("withdrawn", {
      company: "Yew",
      status: "closed",
      outcome: "no_offer",
      cause: "withdrawn",
      is_waiting: false,
      waiting_since: null,
    });
    const filled = application("filled", {
      company: "Maple",
      status: "closed",
      outcome: "no_offer",
      cause: "position_filled",
      is_waiting: false,
      waiting_since: null,
    });
    const apps = [withdrawn, filled, rejected, appliedNew];
    for (const sort of ["progress", "next"] as const) {
      expect(order(sort, apps, "closed")).toEqual(["rejected", "filled", "withdrawn"]);
    }
  });

  it("shows Active applications and Offers by default, leaving out the other Closed ones", () => {
    for (const sort of ["progress", "application", "next", "location"] as const) {
      expect(order(sort, all, "all")).not.toContain("rejected");
      expect(order(sort, all, "all")).toContain("offer");
    }
  });

  it("shows only the progress value a filter picks, in the sort's order (BIG-252)", () => {
    expect(order("progress", all, "waiting")).toEqual(["waiting-two"]);
    expect(order("progress", all, "applied")).toEqual(["applied-new", "applied-old"]);
    expect(order("application", all, "applied")).toEqual(["applied-old", "applied-new"]);
    expect(order("progress", all, "closed")).toEqual(["rejected"]);
    expect(order("progress", all, "offer")).toEqual(["offer"]);
    expect(order("progress", all, "unscheduled")).toEqual([]);
  });

  it("breaks a tie between Applied ones of the same day by company A–Z", () => {
    const sameDay = application("same-day", { company: "Aspen", applied_on: "2026-11-01", waiting_since: "2026-11-01" });
    expect(order("progress", [appliedNew, sameDay, appliedOld])).toEqual(["same-day", "applied-new", "applied-old"]);
  });

  it("puts applications whose interviews ahead are all Unscheduled after the booked ones and before Waiting", () => {
    const tbd = (n: number) => interview(`tbd-${n}`, { at: null, completed: false });
    /** Next round · date TBD: Round 3 awaits a date. */
    const tbdRound3 = application("tbd-round3", {
      company: "TBD Three",
      is_waiting: false,
      waiting_since: null,
      interviews: [done(1), done(2), tbd(3)],
    });
    /** Next round · date TBD: Round 1 awaits a date. */
    const tbdRound1 = application("tbd-round1", { company: "TBD One", is_waiting: false, waiting_since: null, interviews: [tbd(1)] });
    /** Booked: Round 1 on Dec 2, and an Unscheduled Round 2 after it, so Interview scheduled. */
    const bookedThenTbd = application("booked-then-tbd", {
      company: "Booked",
      is_waiting: false,
      waiting_since: null,
      interviews: [upcoming(1, "2026-12-02T15:00:00Z"), tbd(2)],
    });
    const apps = [waitingTwo, tbdRound1, tbdRound3, bookedThenTbd, round3];
    expect(order("progress", apps)).toEqual(["round3", "booked-then-tbd", "tbd-round3", "tbd-round1", "waiting-two"]);
    expect(order("next", apps)).toEqual(["booked-then-tbd", "round3", "tbd-round1", "tbd-round3", "waiting-two"]);
    expect(sortApplications([tbdRound1])[0].group).toEqual({ id: "unscheduled", label: "Next round · date TBD" });
  });

  it("gives each row the group its progress shows", () => {
    const groups = sortApplications(all).map((row) => row.group.label);
    expect(new Set(groups)).toEqual(new Set(["Interview scheduled", "Waiting", "Applied", "Offer"]));
    expect(sortApplications(all, { shown: "closed" })[0].group).toEqual({ id: "closed", label: "Closed" });
    expect(sortApplications([round1])[0].group).toEqual({ id: "scheduled", label: "Interview scheduled" });
  });
});

describe("parseApplicationSort", () => {
  it("reads a sort from the URL, and falls back to progress", () => {
    expect(parseApplicationSort("location")).toBe("location");
    expect(parseApplicationSort(null)).toBe("progress");
    expect(parseApplicationSort("nonsense")).toBe("progress");
  });
});
