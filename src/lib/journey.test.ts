import { describe, expect, it } from "vitest";
import {
  firstName,
  howFarTitle,
  interviewsByMonth,
  journeyCounts,
  journeyGroups,
  roundsReached,
  upcomingJourneyInterviews,
  viewerCopy,
  waitingDays,
  type JourneyApplication,
  type JourneyInterview,
} from "@/lib/journey";

const NOW = new Date(2026, 10, 18, 12, 0);
const at = (month: number, day: number, hour = 14) => new Date(2026, month, day, hour).toISOString();

function interview(when: string, title = "Technical"): JourneyInterview {
  return { category: "technical", title, at: when, completed: new Date(when) <= NOW };
}

function app(fields: Partial<JourneyApplication>): JourneyApplication {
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

describe("viewerCopy", () => {
  it("names the job seeker by first name, without pronouns", () => {
    const copy = viewerCopy("Wisam Zaghal");
    expect(copy.invitation).toBe("Wisam shared a job search with you");
    expect(copy.open).toBe("See Wisam’s progress");
    expect(copy.wrongPasscode).toBe("That passcode didn’t match. Check the message from Wisam and try again.");
    expect(copy.expired).toBe("Ask Wisam to renew it.");
    expect(copy.heading).toBe("Wisam’s journey");
    expect(copy.appName).toBe("Wisam’s Bigfoot");
    for (const text of Object.values(copy)) expect(text).not.toMatch(/\b(he|his|him|she|her|they|their|them)\b/i);
  });

  it("words everything without a name for a link made before names were stored", () => {
    const copy = viewerCopy(null);
    expect(copy.invitation).toBe("A job search was shared with you");
    expect(copy.appName).toBe("Bigfoot");
    expect(copy.footer).toBe("The job seeker shared this view-only page with you. Notes and prep stay private.");
    for (const text of Object.values(copy)) expect(text).not.toMatch(/\bnull\b/);
  });

  it("takes the first word of the name", () => {
    expect(firstName("  Cher ")).toBe("Cher");
    expect(firstName("")).toBeNull();
  });
});

describe("journeyGroups", () => {
  it("groups Offers, Interviewing, Waiting and Applied, leaving out empty groups", () => {
    const offer = app({ company: "Cobalt", offer: true });
    const booked = app({ company: "Tilth", interviews: [interview(at(10, 19))] });
    const waiting = app({ company: "Fernway", is_waiting: true, waiting_since: at(10, 5), interviews: [interview(at(10, 5))] });
    const applied = app({ company: "Quillon", is_waiting: true, waiting_since: "2026-11-11" });
    expect(journeyGroups([applied, waiting, booked, offer]).map((g) => [g.id, g.applications])).toEqual([
      ["offer", [offer]],
      ["scheduled", [booked]],
      ["waiting", [waiting]],
      ["applied", [applied]],
    ]);
    expect(journeyGroups([waiting]).map((g) => g.id)).toEqual(["waiting"]);
    expect(journeyGroups([applied]).map((g) => g.id)).toEqual(["applied"]);
    expect(journeyGroups([])).toEqual([]);
  });
});

describe("journeyCounts", () => {
  it("counts Offers, interviews in the next 2 weeks, interviews completed this month and applications waiting", () => {
    const apps = [
      app({ offer: true, interviews: [interview(at(10, 3)), interview(at(9, 20))] }),
      app({ interviews: [interview(at(10, 10)), interview(at(10, 19)), interview(at(10, 30)), interview(at(11, 20))] }),
      app({ is_waiting: true, waiting_since: "2026-11-02" }),
    ];
    expect(journeyCounts({ applications: apps, other_completed_interviews: [] }, NOW).map((c) => [c.value, c.label])).toEqual([
      [1, "Offer to decide"],
      [2, "Interviews in the next 2 weeks"],
      [2, "Interviews completed this month"],
      [1, "waiting to hear back"],
    ]);
  });

  it("counts both Applied and Waiting applications as waiting to hear back (BIG-364)", () => {
    const applied = app({ is_waiting: true, waiting_since: "2026-11-02" });
    const waiting = app({ is_waiting: true, waiting_since: at(9, 15), interviews: [interview(at(9, 15))] });
    const counts = journeyCounts({ applications: [applied, waiting], other_completed_interviews: [] }, NOW);
    expect(counts.at(-1)).toEqual({ id: "waiting", value: 2, label: "waiting to hear back" });
    expect(journeyGroups([applied, waiting]).map((g) => g.id)).toEqual(["waiting", "applied"]);
  });

  it("counts the other Closed applications' interviews completed this month too", () => {
    const journey = {
      applications: [app({ interviews: [interview(at(10, 10))] })],
      other_completed_interviews: [at(9, 28), at(10, 4), at(10, 12)].map((when) => ({ at: when, company_number: 2 })),
    };
    expect(journeyCounts(journey, NOW).find((c) => c.id === "completed")?.value).toBe(3);
  });

  it("says one completed interview in the singular", () => {
    const journey = { applications: [], other_completed_interviews: [{ at: at(10, 4), company_number: 2 }] };
    expect(journeyCounts(journey, NOW).find((c) => c.id === "completed")?.label).toBe("Interview completed this month");
  });

  it("says one or none in the singular or plural", () => {
    expect(
      journeyCounts({ applications: [app({ interviews: [interview(at(10, 19))] })], other_completed_interviews: [] }, NOW).map(
        (c) => c.label,
      ),
    ).toEqual(["Offers to decide", "Interview in the next 2 weeks", "Interviews completed this month", "waiting to hear back"]);
  });
});

describe("upcomingJourneyInterviews", () => {
  it("lists Active applications' upcoming interviews soonest first, not an Offer's", () => {
    const later = app({ company: "Lumen", interviews: [interview(at(10, 25), "Leadership")] });
    const sooner = app({ company: "Tilth", interviews: [interview(at(10, 10)), interview(at(10, 19), "Hiring Manager")] });
    const offer = app({ offer: true, interviews: [interview(at(10, 20), "Paperwork")] });
    expect(upcomingJourneyInterviews([later, sooner, offer], NOW).map((d) => d.interview.title)).toEqual(["Hiring Manager", "Leadership"]);
  });
});

describe("waitingDays", () => {
  it("counts calendar days since Waiting since", () => {
    expect(waitingDays(app({ waiting_since: "2026-11-05" }), NOW)).toBe(13);
    expect(waitingDays(app({ waiting_since: at(10, 17, 9) }), NOW)).toBe(1);
    expect(waitingDays(app({}), NOW)).toBeNull();
  });
});

describe("Unscheduled interviews on the journey (BIG-221)", () => {
  const tbd: JourneyInterview = { category: "people_management", title: "Leadership", at: null, completed: false };
  const lumen = app({ company: "Lumen Bio", interviews: [interview(at(10, 8)), tbd] });
  const northwind = app({ company: "Northwind", interviews: [interview(at(10, 29), "Onsite Loop"), tbd] });

  it("put an application with only Unscheduled ones ahead in its own group, after Interviewing", () => {
    const waiting = app({ company: "Fernway", is_waiting: true, waiting_since: at(10, 5), interviews: [interview(at(10, 5))] });
    expect(journeyGroups([waiting, lumen, northwind]).map((g) => [g.id, g.applications.map((a) => a.company)])).toEqual([
      ["scheduled", ["Northwind"]],
      ["unscheduled", ["Lumen Bio"]],
      ["waiting", ["Fernway"]],
    ]);
  });

  it("stay off the upcoming list and the counts of interviews in the next 2 weeks", () => {
    expect(upcomingJourneyInterviews([lumen, northwind], NOW).map(({ interview: i }) => i.title)).toEqual(["Onsite Loop"]);
    const [, upcoming] = journeyCounts({ applications: [lumen, northwind], other_completed_interviews: [] }, NOW);
    expect(upcoming).toMatchObject({ id: "upcoming", value: 1 });
  });
});

describe("howFarTitle", () => {
  it("names the job seeker without a pronoun, or the search without a name", () => {
    expect(howFarTitle("Wisam Zaghal")).toBe("How far Wisam has got");
    expect(howFarTitle(null)).toBe("How far the search has got");
  });
});

describe("interviewsByMonth", () => {
  // NOW is Nov 18, 2026; `at` takes a zero-based month.
  const closed = (when: string, company_number = 9) => ({ at: when, company_number });

  it("counts every completed interview per month, from the first application's month to this one", () => {
    const journey = {
      first_applied_on: "2026-09-08",
      applications: [
        app({ company_number: 1, interviews: [interview(at(8, 20)), interview(at(10, 2)), interview(at(10, 25))] }),
        app({ company: "Offer Co", company_number: 2, offer: true, interviews: [interview(at(9, 5))] }),
      ],
      other_completed_interviews: [closed(at(9, 12)), closed(at(9, 30))],
    };
    const months = interviewsByMonth(journey, NOW);
    expect(months?.months.map((m) => [m.start.getMonth(), m.count, m.current])).toEqual([
      [8, 1, false],
      [9, 3, false],
      // Nov 25 is still ahead.
      [10, 1, true],
    ]);
    expect(months?.line).toBe("5 interviews with 3 companies since September");
  });

  it("shows at most the last 6 months and counts only their interviews and companies", () => {
    const journey = {
      first_applied_on: "2026-01-10",
      applications: [app({ company_number: 1, interviews: [interview(at(1, 3)), interview(at(10, 3))] })],
      other_completed_interviews: [closed(at(5, 1), 4), closed(at(6, 1), 4)],
    };
    const months = interviewsByMonth(journey, NOW);
    expect(months?.months.map((m) => m.start.getMonth())).toEqual([5, 6, 7, 8, 9, 10]);
    expect(months?.line).toBe("3 interviews with 2 companies since June");
  });

  it("counts one company once however many applications or interviews it has", () => {
    const journey = {
      first_applied_on: "2026-11-01",
      applications: [
        app({ company_number: 1, interviews: [interview(at(10, 3))] }),
        app({ title: "Lead", company_number: 1, interviews: [interview(at(10, 4))] }),
      ],
      other_completed_interviews: [],
    };
    expect(interviewsByMonth(journey, NOW)?.line).toBe("2 interviews with 1 company since November");
  });

  it("says one interview in the singular", () => {
    const journey = { first_applied_on: "2026-11-01", applications: [], other_completed_interviews: [closed(at(10, 3))] };
    expect(interviewsByMonth(journey, NOW)?.line).toBe("1 interview with 1 company since November");
  });

  it("is null with no completed interview in the months shown, or no applications", () => {
    expect(
      interviewsByMonth(
        { first_applied_on: "2026-11-01", applications: [app({ interviews: [interview(at(10, 25))] })], other_completed_interviews: [] },
        NOW,
      ),
    ).toBeNull();
    expect(interviewsByMonth({ first_applied_on: null, applications: [], other_completed_interviews: [] }, NOW)).toBeNull();
  });
});

describe("roundsReached", () => {
  it("lists Active applications with a completed interview, furthest first, then company A to Z", () => {
    const two = [interview(at(10, 1)), interview(at(10, 2))];
    const rounds = roundsReached([
      app({ company: "Northwind", interviews: [interview(at(10, 1)), interview(at(10, 25))] }),
      app({ company: "Fernway", interviews: [...two, interview(at(10, 3))] }),
      app({ company: "Cobalt", offer: true, interviews: [...two, interview(at(10, 3)), interview(at(10, 4))] }),
      app({ company: "Lumen", interviews: [interview(at(10, 1))] }),
      app({ company: "Quillon", interviews: [interview(at(10, 25))] }),
      app({ company: "Applied Co" }),
    ]);
    expect(rounds.map(({ application, round }) => [application.company, round])).toEqual([
      ["Fernway", 3],
      ["Lumen", 1],
      ["Northwind", 1],
    ]);
  });
});
