import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  applicationProgress,
  byInterviewOrder,
  calendarDaysBetween,
  getUnscheduled,
  interviewsToAsk,
  isOver,
  isScheduled,
  isUnscheduled,
  nextScheduledInterview,
  parseInterviewCategory,
  prepLookBack,
  prepTakeaways,
  takeawayShowsOn,
  upcomingInterviews,
  waitGroup,
  waitLabel,
  applicationsSummary,
  getApplicationGroups,
  parseProgressFilter,
  progressCounts,
  PROGRESS_VALUES,
  sortApplications,
  hasInterviewNotes,
  interviewSections,
  interviewsLatestFirst,
  paragraphs,
  parseDay,
  questions,
  roundNumber,
  roundTitle,
  getCalendarInterviews,
  getCompleted,
  interviewsSummary,
  getStats,
  getUpcoming,
  nextUp,
  categoryLabel,
  INTERVIEW_CATEGORIES,
  INTERVIEW_CATEGORY_OPTIONS,
  lastCompletedInterview,
  LOCATION_OPTIONS,
  LOCATIONS,
  locationText,
  nextInterview,
  OUTCOME_OPTIONS,
  outcomeSummary,
  takeaways,
  titleForCategory,
  applicationParticipants,
  participantOption,
  participantText,
  withParticipants,
  OUTCOMES,
  SOURCE_OPTIONS,
  SOURCES,
  STATUS_OPTIONS,
  STATUSES,
  type Application,
  type Interview,
  type InterviewCategory,
  causeOutcome,
  CAUSES,
  closedLabel,
} from "@/lib/applications";

function interview(id: string, at: string, completed: boolean): Interview {
  return {
    id,
    application_id: "a",
    category: "technical",
    title: "Technical",
    at,
    cancelled: false,
    what_they_asked: null,
    how_it_went: null,
    takeaway: null,
    prep_notes: null,
    participants: [],
    completed,
    created_at: "",
    updated_at: "",
  };
}

function application(id: string, overrides: Partial<Application>): Application {
  return {
    id,
    company: id,
    title: "Engineer",
    posting_url: null,
    location: null,
    office_days: null,
    salary: null,
    applied_on: "2026-11-01",
    source: "posting",
    status: "active",
    outcome: null,
    cause: null,
    closed_on: null,
    outcome_note: null,
    interviews: [],
    is_waiting: true,
    waiting_since: "2026-11-01",
    is_sample: false,
    created_at: "",
    updated_at: "",
    ...overrides,
  };
}

const applied = application("applied", {});
const waiting = application("waiting", { interviews: [interview("first", "2026-10-20T15:00:00Z", true)] });
const scheduled = application("scheduled", {
  is_waiting: false,
  interviews: [interview("past", "2026-11-02T15:00:00Z", true), interview("next", "2026-12-01T15:00:00Z", false)],
});
const offer = application("offer", { status: "closed", outcome: "offer", is_waiting: false });
const rejected = application("rejected", {
  status: "closed",
  outcome: "no_offer",
  cause: "rejected",
  is_waiting: false,
  interviews: [interview("old", "2026-11-03T15:00:00Z", true)],
});

describe("interviewsLatestFirst (BIG-205)", () => {
  const added = (id: string, at: string | null, created_at: string): Interview => ({ ...interview(id, "", at !== null), at, created_at });
  const first = added("first", "2026-11-02T15:00:00Z", "2026-10-01T09:00:00Z");
  const second = added("second", "2026-11-09T15:00:00Z", "2026-10-02T09:00:00Z");
  const tbd = added("tbd", null, "2026-09-01T09:00:00Z");
  const tbdLater = added("tbd-later", null, "2026-10-05T09:00:00Z");

  it("puts the latest Round first and Round 1 last, whatever order the list is in", () => {
    const app = application("a", { interviews: [first, tbdLater, second, tbd] });
    expect(interviewsLatestFirst(app).map((i) => roundNumber(app, i))).toEqual([4, 3, 2, 1]);
    expect(interviewsLatestFirst(app).map((i) => i.id)).toEqual(["tbd-later", "tbd", "second", "first"]);
  });

  it("is empty for an application with no interviews", () => {
    expect(interviewsLatestFirst(application("a", { interviews: [] }))).toEqual([]);
  });
});

describe("roundNumber", () => {
  const added = (id: string, at: string, created_at: string): Interview => ({ ...interview(id, at, true), created_at });
  const first = added("first", "2026-11-02T15:00:00Z", "2026-10-01T09:00:00Z");
  const second = added("second", "2026-11-09T15:00:00Z", "2026-10-02T09:00:00Z");
  const third = added("third", "2026-11-16T15:00:00Z", "2026-10-03T09:00:00Z");

  it("counts from 1 by date, whatever order the list is in", () => {
    const app = application("a", { interviews: [third, first, second] });
    expect([first, second, third].map((i) => roundNumber(app, i))).toEqual([1, 2, 3]);
  });

  it("orders by the instant, not the text, when times carry different offsets", () => {
    const early = added("early", "2026-11-02T10:00:00-05:00", "2026-10-02T09:00:00Z");
    const late = added("late", "2026-11-02T14:00:00Z", "2026-10-01T09:00:00Z");
    const app = application("a", { interviews: [late, early] });
    expect(roundNumber(app, late)).toBe(1);
    expect(roundNumber(app, early)).toBe(2);
  });

  it("counts interviews at the same time in the order they were added", () => {
    const later = added("aaa", "2026-11-09T15:00:00Z", "2026-10-05T09:00:00Z");
    const app = application("a", { interviews: [first, later, second] });
    expect(roundNumber(app, second)).toBe(2);
    expect(roundNumber(app, later)).toBe(3);
  });

  it("renumbers the later interviews after one is deleted", () => {
    const app = application("a", { interviews: [first, second, third] });
    expect(roundNumber(app, third)).toBe(3);
    const afterDelete = { ...app, interviews: app.interviews.filter((i) => i.id !== second.id) };
    expect(roundNumber(afterDelete, first)).toBe(1);
    expect(roundNumber(afterDelete, third)).toBe(2);
  });

  it("counts a Closed application's interviews the same way", () => {
    const app = application("a", {
      status: "closed",
      outcome: "no_offer",
      cause: "rejected",
      is_waiting: false,
      interviews: [first, second, third],
    });
    expect(roundNumber(app, second)).toBe(2);
  });

  it("goes by id for interviews at the same time, added at the same time", () => {
    const b = added("b", "2026-11-09T15:00:00Z", "2026-10-02T09:00:00Z");
    const a = added("a", "2026-11-09T15:00:00Z", "2026-10-02T09:00:00Z");
    const app = application("x", { interviews: [b, a] });
    expect(roundNumber(app, a)).toBe(1);
    expect(roundNumber(app, b)).toBe(2);
  });

  it("goes by date before the order added", () => {
    const next = added("next", "2026-12-01T15:00:00Z", "2026-09-01T09:00:00Z");
    const app = application("a", { interviews: [first, next] });
    expect(roundNumber(app, next)).toBe(2);
  });

  it("is 0 for an interview that isn't the application's", () => {
    expect(roundNumber(application("a", { interviews: [first] }), second)).toBe(0);
  });

  it("puts the round before the title", () => {
    expect(roundTitle(3, "Retrospective System Design")).toBe("Round 3 · Retrospective System Design");
  });
});

describe("the progress filter (BIG-252)", () => {
  it("reads a progress value from the URL, and anything else as All", () => {
    expect(parseProgressFilter("waiting")).toBe("waiting");
    expect(parseProgressFilter("applied")).toBe("applied");
    expect(parseProgressFilter("closed")).toBe("closed");
    expect(parseProgressFilter("all")).toBe("all");
    expect(parseProgressFilter("everything")).toBe("all");
    expect(parseProgressFilter(null)).toBe("all");
  });

  it("counts each choice: All is Active applications and Offers, Closed the other Closed ones", () => {
    expect(progressCounts([applied, waiting, scheduled, offer, rejected])).toEqual({
      all: 4,
      scheduled: 1,
      unscheduled: 0,
      waiting: 1,
      applied: 1,
      ghosted: 0,
      offer: 1,
      closed: 1,
    });
  });

  it("sums up the page as Active, Offers and Closed, leaving out counts at zero", () => {
    expect(applicationsSummary([applied, scheduled, offer, rejected])).toEqual([
      { id: "active", text: "2 Active" },
      { id: "offers", text: "1 Offer" },
      { id: "closed", text: "1 Closed" },
    ]);
    expect(applicationsSummary([applied])).toEqual([{ id: "active", text: "1 Active" }]);
    expect(applicationsSummary([])).toEqual([]);
  });
});

describe("getApplicationGroups", () => {
  it("has Interview scheduled, Waiting, Applied and Offer, in order of progress, and leaves other Closed applications off", () => {
    const columns = getApplicationGroups([applied, waiting, scheduled, offer, rejected]);
    expect(columns.map((c) => [c.label, c.applications.map((a) => a.id)])).toEqual([
      ["Interview scheduled", ["scheduled"]],
      ["Waiting", ["waiting"]],
      ["Applied", ["applied"]],
      ["Offer", ["offer"]],
    ]);
  });

  it("keeps only the group a progress filter picks (BIG-252)", () => {
    expect(getApplicationGroups([applied, scheduled, offer, rejected], { shown: "closed" }).map((c) => c.id)).toEqual(["closed"]);
    expect(getApplicationGroups([applied, scheduled], { shown: "offer" })).toEqual([]);
  });

  it("leaves empty columns out", () => {
    expect(getApplicationGroups([scheduled]).map((c) => c.id)).toEqual(["scheduled"]);
    expect(getApplicationGroups([rejected])).toEqual([]);
  });
});

describe("getCalendarInterviews", () => {
  it("keeps past and upcoming interviews of Active applications and completed ones of Closed applications, by date", () => {
    const result = getCalendarInterviews([scheduled, rejected]);
    expect(result.map((d) => d.interview.id)).toEqual(["past", "old", "next"]);
  });

  it("leaves out a Closed application's interviews that were still to come", () => {
    const withdrawn = application("withdrawn", {
      status: "closed",
      outcome: "no_offer",
      cause: "withdrawn",
      interviews: [interview("closed", "2026-11-04T15:00:00Z", true), interview("cancelled", "2026-12-02T15:00:00Z", false)],
    });
    expect(getCalendarInterviews([withdrawn]).map((d) => d.interview.id)).toEqual(["closed"]);
  });
});

describe("getCompleted (BIG-308)", () => {
  it("keeps every completed interview, of Active and Closed applications alike, newest first", () => {
    expect(getCompleted([scheduled, rejected]).map((d) => d.interview.id)).toEqual(["old", "past"]);
  });

  it("leaves out interviews still to come and ones with no date", () => {
    const withdrawn = application("withdrawn", {
      status: "closed",
      outcome: "no_offer",
      cause: "withdrawn",
      interviews: [interview("closed", "2026-11-04T15:00:00Z", true), interview("cancelled", "2026-12-02T15:00:00Z", false)],
    });
    const tbd = application("tbd", { interviews: [{ ...interview("tbd", "2026-11-01T15:00:00Z", false), at: null }] });
    expect(getCompleted([withdrawn, tbd]).map((d) => d.interview.id)).toEqual(["closed"]);
  });
});

describe("interviewsSummary (BIG-308)", () => {
  it("counts interviews coming up, Date TBD, and completed, leaving out counts at zero", () => {
    const tbd = application("tbd", { interviews: [{ ...interview("tbd", "2026-11-01T15:00:00Z", false), at: null }] });
    expect(interviewsSummary([scheduled, rejected, tbd])).toEqual([
      { id: "coming-up", text: "1 coming up" },
      { id: "date-tbd", text: "1 Date TBD" },
      { id: "completed", text: "2 completed" },
    ]);
    expect(interviewsSummary([applied])).toEqual([]);
  });
});

describe("nextInterview and lastCompletedInterview", () => {
  const app = application("both", {
    is_waiting: false,
    interviews: [
      interview("old", "2026-11-01T15:00:00Z", true),
      interview("recent", "2026-11-02T15:00:00Z", true),
      interview("next", "2026-12-01T15:00:00Z", false),
    ],
  });

  it("finds the soonest one ahead and the latest completed one", () => {
    expect(nextInterview(app)?.id).toBe("next");
    expect(lastCompletedInterview(app)?.id).toBe("recent");
    expect(lastCompletedInterview(application("none", { interviews: [] }))).toBeNull();
  });
});

describe("getStats", () => {
  it("counts Active, Offers, upcoming interviews and applications waiting to hear back", () => {
    const sooner = application("sooner", {
      is_waiting: false,
      interviews: [interview("soon", "2026-11-20T15:00:00Z", false)],
    });
    const stats = getStats([applied, scheduled, sooner, offer, rejected]);
    expect(stats.active).toBe(3);
    expect(stats.offers).toBe(1);
    expect(stats.upcoming).toBe(getUpcoming([applied, scheduled, sooner]).length);
    expect(stats.waiting).toBe(1);
  });
});

describe("nextUp", () => {
  it("is the soonest upcoming interview of an Active application", () => {
    const sooner = application("sooner", { is_waiting: false, interviews: [interview("soon", "2026-11-20T15:00:00Z", false)] });
    const closed = application("closed", {
      status: "closed",
      outcome: "no_offer",
      cause: "withdrawn",
      interviews: [interview("d", "2026-11-19T15:00:00Z", false)],
    });
    expect(nextUp([scheduled, sooner, closed])?.interview.id).toBe("soon");
    expect(nextUp([scheduled, sooner, closed])?.application.id).toBe("sooner");
  });

  it("is null when nothing is upcoming", () => {
    expect(nextUp([applied, rejected])).toBeNull();
  });
});

describe("getUpcoming", () => {
  it("lists upcoming interviews of Active applications, soonest first, leaving past and Closed ones out", () => {
    const later = application("later", {
      is_waiting: false,
      interviews: [interview("in-2027", "2027-01-05T15:00:00Z", false), interview("in-dec", "2026-12-10T15:00:00Z", false)],
    });
    const doneWithUpcoming = application("closed", {
      status: "closed",
      outcome: "no_offer",
      cause: "withdrawn",
      is_waiting: false,
      interviews: [interview("cancelled", "2026-11-30T15:00:00Z", false)],
    });
    const result = getUpcoming([later, scheduled, doneWithUpcoming, applied]);
    expect(result.map((d) => [d.application.id, d.interview.id])).toEqual([
      ["scheduled", "next"],
      ["later", "in-dec"],
      ["later", "in-2027"],
    ]);
  });
});

/** The values of a `Name = Literal[...]` in api/app/domain.py. */
function pythonLiteral(name: string) {
  const source = readFileSync("api/app/domain.py", "utf8");
  const body = source.match(new RegExp(`^${name} = Literal\\[([^\\]]*)\\]`, "m"))?.[1];
  if (!body) throw new Error(`api/app/domain.py has no ${name} Literal`);
  return [...body.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

describe.each([
  ["Status", STATUSES, STATUS_OPTIONS],
  ["Outcome", OUTCOMES, OUTCOME_OPTIONS],
  ["Location", LOCATIONS, LOCATION_OPTIONS],
  ["Source", SOURCES, SOURCE_OPTIONS],
  ["InterviewCategory", INTERVIEW_CATEGORIES, INTERVIEW_CATEGORY_OPTIONS],
] as const)("%s options", (name, values, options) => {
  it("match the API's allowed values, in order", () => {
    expect(values).toEqual(pythonLiteral(name));
  });

  it("give every value a distinct label and nothing else", () => {
    expect(Object.keys(options)).toEqual([...values]);
    const labels = Object.values(options).map((o) => o.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels.every((label) => label.trim() !== "")).toBe(true);
  });
});

describe("titleForCategory", () => {
  it("follows the category while the title is still the old category's name, or blank", () => {
    expect(titleForCategory("Recruiter", "recruiter", "system_design")).toBe("System design");
    expect(titleForCategory("Hiring Manager", "hiring_manager", "culture")).toBe("Culture");
    expect(titleForCategory(" ", "recruiter", "culture")).toBe("Culture");
  });

  it("keeps a title the job seeker wrote", () => {
    expect(titleForCategory("Retrospective System Design", "system_design", "technical")).toBe("Retrospective System Design");
  });
});

describe("locationText", () => {
  it("reads as one line: In-office, Remote, Hybrid, or Hybrid with its days", () => {
    expect(locationText({ location: "in_office", office_days: null })).toBe("In-office");
    expect(locationText({ location: "remote", office_days: null })).toBe("Remote");
    expect(locationText({ location: "hybrid", office_days: null })).toBe("Hybrid");
    expect(locationText({ location: "hybrid", office_days: 3 })).toBe("Hybrid - 3x a week");
  });

  it("is null when no location is set", () => {
    expect(locationText({ location: null, office_days: null })).toBeNull();
  });
});

describe("interviewSections (BIG-174)", () => {
  it("splits the next interview from the later ones, and puts the completed ones newest first", () => {
    const app = application("a", {
      interviews: [
        interview("old", "2026-11-01T10:00:00Z", true),
        interview("recent", "2026-11-05T10:00:00Z", true),
        interview("next", "2026-12-01T10:00:00Z", false),
        interview("later", "2026-12-09T10:00:00Z", false),
      ],
    });
    const { next, later, completed } = interviewSections(app);
    expect(next?.id).toBe("next");
    expect(later.map((i) => i.id)).toEqual(["later"]);
    expect(completed.map((i) => i.id)).toEqual(["recent", "old"]);
  });

  it("has no next interview when none is ahead", () => {
    expect(interviewSections(application("a", { interviews: [interview("old", "2026-11-01T10:00:00Z", true)] })).next).toBeNull();
  });
});

describe("paragraphs", () => {
  it("splits notes at blank lines, trimmed, dropping empty ones", () => {
    expect(paragraphs("  One\nstill one\n\n \n Two \n\n")).toEqual(["One\nstill one", "Two"]);
    expect(paragraphs(null)).toEqual([]);
  });
});

describe("Interview notes", () => {
  it("are there when any of the three fields has text", () => {
    const none = { what_they_asked: null, how_it_went: null, takeaway: null };
    expect(hasInterviewNotes(none)).toBe(false);
    expect(hasInterviewNotes({ ...none, how_it_went: "  " })).toBe(false);
    expect(hasInterviewNotes({ ...none, what_they_asked: "Why us?" })).toBe(true);
    expect(hasInterviewNotes({ ...none, how_it_went: "Fine" })).toBe(true);
    expect(hasInterviewNotes({ ...none, takeaway: "Slow down" })).toBe(true);
  });

  it("read what they asked as one question per line, trimmed, blank lines dropped", () => {
    expect(questions(" Why us? \n\nWhy now?\n  ")).toEqual(["Why us?", "Why now?"]);
    expect(questions(null)).toEqual([]);
  });
});

describe("prepTakeaways", () => {
  /** A completed interview on a November day, of a category, with a takeaway or none. Its title is its category's name. */
  const done = (id: string, day: number, category: InterviewCategory, takeaway: string | null = null): Interview => ({
    ...interview(id, `2026-11-${String(day).padStart(2, "0")}T15:00:00Z`, true),
    category,
    title: categoryLabel(category),
    takeaway,
  });
  const ahead = (id: string, category: InterviewCategory): Interview => ({
    ...interview(id, "2026-12-01T15:00:00Z", false),
    category,
    title: categoryLabel(category),
  });

  const deepDive = ahead("deep-dive", "project_deep_dive");
  const lumen = application("lumen", {
    company: "Lumen Bio",
    interviews: [
      done("screen", 6, "recruiter", "Ask about the team first."),
      done("manager", 13, "hiring_manager", "Lead with the decision."),
      done("chat", 14, "recruiter", "  "),
      deepDive,
    ],
  });
  const fernway = application("fernway", {
    company: "Fernway Health",
    interviews: [
      done("old-dive", 3, "project_deep_dive", "Draw the diagram first."),
      done("new-dive", 10, "project_deep_dive", "Name the trade-off."),
    ],
  });
  const summary = (takeaways: ReturnType<typeof prepTakeaways>) => takeaways.map((t) => [t.rule, t.application.company, t.interview.id]);

  it("is nothing when no completed interview has a takeaway", () => {
    const quiet = application("quiet", { interviews: [done("screen", 6, "recruiter"), deepDive] });
    expect(prepTakeaways([quiet], quiet, deepDive)).toEqual([]);
  });

  it("takes the latest completed interview of the same application that has one, skipping blank ones", () => {
    expect(summary(prepTakeaways([lumen], lumen, deepDive))).toEqual([["same_application", "Lumen Bio", "manager"]]);
  });

  it("takes only the latest of the same category at another application when its own has none", () => {
    const quiet = application("quiet", { interviews: [deepDive] });
    expect(summary(prepTakeaways([quiet, fernway], quiet, deepDive))).toEqual([["same_category", "Fernway Health", "new-dive"]]);
  });

  it("shows both, the same application's first, carrying only the application's id and company", () => {
    const takeaways = prepTakeaways([fernway, lumen], lumen, deepDive);
    expect(summary(takeaways)).toEqual([
      ["same_application", "Lumen Bio", "manager"],
      ["same_category", "Fernway Health", "new-dive"],
    ]);
    expect(takeaways[1].application).toEqual({ id: "fernway", company: "Fernway Health" });
  });

  it("shows an interview both rules could point at once, looking elsewhere for the same category", () => {
    const second = ahead("second", "hiring_manager");
    const own = application("own", { interviews: [done("first", 12, "hiring_manager", "Slow down."), second] });
    const other = application("other", { interviews: [done("theirs", 5, "hiring_manager", "Bring numbers.")] });
    expect(summary(prepTakeaways([own, other], own, second))).toEqual([
      ["same_application", "own", "first"],
      ["same_category", "other", "theirs"],
    ]);
    expect(summary(prepTakeaways([own], own, second))).toEqual([["same_application", "own", "first"]]);
  });

  it("matches another application's interview by category, whatever the titles say", () => {
    const retro = { ...ahead("retro", "system_design"), title: "Retrospective System Design" };
    const quiet = application("quiet", { interviews: [retro] });
    const other = application("other", {
      company: "Other",
      interviews: [
        { ...done("fe", 9, "system_design", "Start from the user."), title: "FE System Design" },
        // Same title, another category: not a match.
        { ...done("named-alike", 11, "technical", "Not this one."), title: "Retrospective System Design" },
      ],
    });
    expect(summary(prepTakeaways([quiet, other], quiet, retro))).toEqual([["same_category", "Other", "fe"]]);
  });

  it("counts an interview whose own application is Closed", () => {
    const rejected = { ...fernway, status: "closed" as const, outcome: "no_offer" as const, cause: "rejected" as const };
    const quiet = application("quiet", { interviews: [deepDive] });
    expect(summary(prepTakeaways([rejected, quiet], quiet, deepDive))).toEqual([["same_category", "Fernway Health", "new-dive"]]);
  });
});

describe("prepLookBack", () => {
  const ahead = interview("next", "2026-12-01T15:00:00Z", false);
  const withAsked = (asked: string | null) =>
    application("a", {
      interviews: [
        { ...interview("first", "2026-11-01T10:00:00Z", true), what_they_asked: "Old question?" },
        { ...interview("last", "2026-11-05T10:00:00Z", true), what_they_asked: asked, takeaway: "Pause first." },
        ahead,
      ],
    });

  it("has They asked last time from the latest completed interview, with the takeaways", () => {
    const app = withAsked("Why us?\n\nWhy now?");
    const lookBack = prepLookBack([app], app, ahead);
    expect(lookBack.theyAsked).toEqual({ from: app.interviews[1], questions: ["Why us?", "Why now?"] });
    expect(lookBack.takeaways.map((t) => t.interview.id)).toEqual(["last"]);
  });

  it("has no They asked last time when that interview has no questions, or nothing is completed", () => {
    const app = withAsked(null);
    expect(prepLookBack([app], app, ahead).theyAsked).toBeNull();
    const fresh = application("fresh", { interviews: [ahead] });
    expect(prepLookBack([fresh], fresh, ahead)).toEqual({ takeaways: [], theyAsked: null });
  });
});

describe("takeawayShowsOn", () => {
  const at = (day: number) => `2026-${day > 30 ? "12" : "11"}-${String(day > 30 ? day - 30 : day).padStart(2, "0")}T15:00:00Z`;
  const make = (id: string, day: number, category: InterviewCategory, completed: boolean, takeaway: string | null = null): Interview => ({
    ...interview(id, at(day), completed),
    category,
    takeaway,
  });
  const manager = make("manager", 13, "hiring_manager", true);
  const lumen = application("lumen", {
    company: "Lumen Bio",
    interviews: [manager, make("deep-dive", 32, "project_deep_dive", false), make("people_management", 39, "people_management", false)],
  });
  const tilth = application("tilth", { company: "Tilth Agritech", interviews: [make("tilth-manager", 31, "hiring_manager", false)] });
  const targets = (showsOn: ReturnType<typeof takeawayShowsOn>) => showsOn.map((t) => [t.rule, t.application.company, t.interview.id]);

  it("is the next interview of its application and the next of its category elsewhere, as if it had a takeaway", () => {
    expect(targets(takeawayShowsOn([lumen, tilth], lumen, manager))).toEqual([
      ["same_application", "Lumen Bio", "deep-dive"],
      ["same_category", "Tilth Agritech", "tilth-manager"],
    ]);
  });

  it("agrees with prepTakeaways once the takeaway is written", () => {
    const written = { ...lumen, interviews: lumen.interviews.map((i) => (i.id === "manager" ? { ...i, takeaway: "Lead." } : i)) };
    const [deepDive] = upcomingInterviews(written);
    const [tilthManager] = tilth.interviews;
    expect(prepTakeaways([written, tilth], written, deepDive).map((t) => t.interview.id)).toEqual(["manager"]);
    expect(prepTakeaways([written, tilth], tilth, tilthManager).map((t) => t.interview.id)).toEqual(["manager"]);
  });

  it("is nothing when nothing is ahead, or a later takeaway shows instead", () => {
    const alone = application("alone", { interviews: [manager] });
    expect(takeawayShowsOn([alone], alone, manager)).toEqual([]);
    const later = make("later", 20, "hiring_manager", true, "Newer lesson.");
    const other = application("other", { interviews: [later] });
    const superseded = { ...lumen, interviews: [manager, make("chat", 15, "recruiter", true, "Newer."), ...upcomingInterviews(lumen)] };
    expect(targets(takeawayShowsOn([superseded, tilth, other], superseded, manager))).toEqual([]);
  });

  it("skips upcoming interviews of Closed applications, and an upcoming interview shows nothing", () => {
    const doneTilth = { ...tilth, status: "closed" as const, outcome: "no_offer" as const, cause: "withdrawn" as const };
    expect(targets(takeawayShowsOn([lumen, doneTilth], lumen, manager))).toEqual([["same_application", "Lumen Bio", "deep-dive"]]);
    expect(takeawayShowsOn([lumen, tilth], lumen, lumen.interviews[1])).toEqual([]);
  });
});

describe("calendar days", () => {
  it("counts whole days in local time, whatever the hour", () => {
    expect(calendarDaysBetween(new Date(2026, 10, 23, 23, 0), new Date(2026, 10, 25, 1, 0))).toBe(2);
    expect(calendarDaysBetween(new Date(2026, 10, 23, 9), new Date(2026, 10, 23, 22))).toBe(0);
    expect(calendarDaysBetween(new Date(2026, 10, 23), new Date(2026, 9, 28))).toBe(-26);
  });

  it("reads a date-only value as that local day", () => {
    expect(parseDay("2026-11-23").getDate()).toBe(23);
    expect(parseDay("2026-11-23T10:00:00Z").toISOString()).toBe("2026-11-23T10:00:00.000Z");
  });
});

describe("applicationProgress", () => {
  it("is Applied, Waiting, Interview scheduled, Offer, or Closed with its outcome", () => {
    expect(applicationProgress(application("a", {}))).toEqual({ id: "applied", label: "Applied" });
    expect(applicationProgress(waiting)).toEqual({ id: "waiting", label: "Waiting" });
    expect(applicationProgress(application("a", { interviews: [interview("n", "2099-01-01T00:00:00Z", false)] })).label).toBe(
      "Interview scheduled",
    );
    expect(applicationProgress(application("a", { status: "closed", outcome: "offer" })).label).toBe("Offer");
    expect(applicationProgress(application("a", { status: "closed", outcome: "no_offer", cause: "withdrawn" })).label).toBe(
      "Closed · Withdrawn",
    );
    expect(applicationProgress(application("a", { status: "closed", outcome: null })).label).toBe("Closed");
  });
});

describe("Applied and Waiting (BIG-364)", () => {
  // The clock is frozen at NOW, Nov 10 (src/test/clock.ts).
  const appliedToday = application("new", { applied_on: "2026-11-10", waiting_since: "2026-11-10" });
  const booked = application("booked", {
    is_waiting: false,
    waiting_since: null,
    interviews: [interview("n", "2026-11-20T15:00:00Z", false)],
  });
  const interviewed = application("interviewed", {
    waiting_since: "2026-10-28T15:00:00Z",
    interviews: [interview("done", "2026-10-28T15:00:00Z", true)],
  });
  const tbdAhead = application("tbd", {
    is_waiting: false,
    waiting_since: null,
    interviews: [interview("done", "2026-10-28T15:00:00Z", true), { ...interview("tbd", "2026-11-20T15:00:00Z", false), at: null }],
  });
  const days = (since: string) => calendarDaysBetween(parseDay(since), new Date());

  it("calls a brand-new application Applied · today, and one with only Completed interviews Waiting", () => {
    expect(applicationProgress(appliedToday).id).toBe("applied");
    expect(waitLabel("applied", days(appliedToday.applied_on))).toBe("Applied · today");
    expect(waitLabel("applied", 1)).toBe("Applied · 1 day");
    expect(waitLabel("applied", 7)).toBe("Applied · 7 days");
    expect(applicationProgress(interviewed).id).toBe("waiting");
    expect(waitLabel("waiting", days(interviewed.waiting_since!))).toBe("Waiting · 13 days");
    expect(waitLabel("waiting", 0)).toBe("Waiting · 0 days");
    expect(waitLabel("applied", null)).toBe("Applied");
  });

  it("keeps one with a Scheduled interview ahead Interview scheduled, and one with an Unscheduled one Next round · date TBD", () => {
    expect(applicationProgress(booked).id).toBe("scheduled");
    expect(applicationProgress(tbdAhead).id).toBe("unscheduled");
    expect(waitGroup(booked)).toBeNull();
    expect(waitGroup(tbdAhead)).toBeNull();
  });

  it("puts each in its own group and filter, and All counts both", () => {
    const apps = [appliedToday, booked, interviewed, tbdAhead];
    expect(getApplicationGroups(apps).map((g) => g.id)).toEqual(["scheduled", "unscheduled", "waiting", "applied"]);
    expect(progressCounts(apps)).toMatchObject({ all: 4, waiting: 1, applied: 1 });
    expect(getApplicationGroups(apps, { shown: "waiting" }).flatMap((g) => g.applications.map((a) => a.id))).toEqual(["interviewed"]);
  });
});

describe("Ghosted in the applications list (BIG-352)", () => {
  const fresh = application("fresh", { company: "Fresh", applied_on: "2026-11-05", waiting_since: "2026-11-05" });
  const stale = application("stale", { company: "Stale", applied_on: "2026-10-01", waiting_since: "2026-10-01" });
  const staler = application("staler", { company: "Staler", applied_on: "2026-09-01", waiting_since: "2026-09-01" });
  const interviewed = application("interviewed", {
    waiting_since: "2026-10-28T15:00:00Z",
    interviews: [interview("done", "2026-10-28T15:00:00Z", true)],
  });
  const apps = [fresh, stale, staler, interviewed];
  // Ghosted is worked out from every application and today (reports.ts's ghostedIn); here, by id.
  const ghosted = (app: Application) => app.id === "stale" || app.id === "staler";

  it("puts Ghosted applications in a group after Applied, which leaves them out", () => {
    expect(getApplicationGroups(apps, { ghosted }).map((g) => [g.id, g.applications.map((a) => a.id)])).toEqual([
      ["waiting", ["interviewed"]],
      ["applied", ["fresh"]],
      ["ghosted", ["stale", "staler"]],
    ]);
    expect(getApplicationGroups(apps).map((g) => g.id)).toEqual(["waiting", "applied"]);
  });

  it("filters by Ghosted, ?progress=ghosted, and All counts them", () => {
    expect(parseProgressFilter("ghosted")).toBe("ghosted");
    expect(PROGRESS_VALUES.slice(PROGRESS_VALUES.indexOf("applied"))).toEqual(["applied", "ghosted", "offer", "closed"]);
    expect(progressCounts(apps, ghosted)).toMatchObject({ all: 4, applied: 1, ghosted: 2, waiting: 1 });
    expect(sortApplications(apps, { shown: "ghosted", ghosted }).map((row) => row.group)).toEqual([
      { id: "ghosted", label: "Ghosted" },
      { id: "ghosted", label: "Ghosted" },
    ]);
    expect(sortApplications(apps, { shown: "applied", ghosted }).map((row) => row.application.id)).toEqual(["fresh"]);
  });

  it("sorts Ghosted after Applied by progress, the longest wait first", () => {
    expect(sortApplications(apps, { ghosted }).map((row) => row.application.id)).toEqual(["interviewed", "fresh", "staler", "stale"]);
    expect(sortApplications(apps, { sort: "next", ghosted }).map((row) => row.application.id)).toEqual([
      "interviewed",
      "fresh",
      "stale",
      "staler",
    ]);
  });

  it("adds N ghosted after Active in the summary line, only when there are some", () => {
    expect(applicationsSummary(apps, ghosted)).toEqual([
      { id: "active", text: "4 Active" },
      { id: "ghosted", text: "2 ghosted" },
    ]);
    expect(applicationsSummary(apps)).toEqual([{ id: "active", text: "4 Active" }]);
  });

  it("labels a Ghosted application with its days, and its progress Ghosted", () => {
    expect(waitLabel("ghosted", 34)).toBe("Ghosted · 34 days");
    expect(applicationProgress(stale, true)).toEqual({ id: "ghosted", label: "Ghosted" });
    expect(applicationProgress(stale)).toEqual({ id: "applied", label: "Applied" });
    // Only an Applied application can be Ghosted.
    expect(applicationProgress(interviewed, true).id).toBe("waiting");
  });
});

describe("Outcome card (BIG-182)", () => {
  const screen = { ...interview("screen", "2026-11-03T15:00:00Z", true), takeaway: "Ask about internal candidates." };
  const manager = { ...interview("manager", "2026-11-12T15:00:00Z", true), takeaway: " Lead with the decision. " };
  const blank = { ...interview("blank", "2026-11-14T15:00:00Z", true), takeaway: "   " };
  const ended = application("ended", {
    status: "closed",
    outcome: "no_offer",
    cause: "rejected",
    applied_on: "2026-10-20",
    closed_on: "2026-11-16",
    interviews: [screen, manager, blank],
  });

  it("lists the takeaways, trimmed, newest interview first, leaving out blank ones", () => {
    expect(takeaways(ended).map(({ from, text }) => [from.id, text])).toEqual([
      ["manager", "Lead with the decision."],
      ["screen", "Ask about internal candidates."],
    ]);
    expect(takeaways(application("none", {}))).toEqual([]);
  });

  it("counts the completed interviews and the days from applying to the closed date", () => {
    expect(outcomeSummary(ended)).toBe("After 3 interviews, 27 days from applying.");
    const upcoming = interview("later", "2026-12-01T15:00:00Z", false);
    expect(outcomeSummary({ ...ended, closed_on: "2026-10-21", interviews: [screen, upcoming] })).toBe(
      "After 1 interview, 1 day from applying.",
    );
  });

  it("leaves out the days without a closed date, and says when it ended before any interview or the same day", () => {
    expect(outcomeSummary({ ...ended, closed_on: null })).toBe("After 3 interviews.");
    expect(outcomeSummary({ ...ended, closed_on: "2026-10-20", interviews: [] })).toBe("Before any interview, on the day you applied.");
  });
});

describe("Participants", () => {
  const dana = { id: "p1", role: "Recruiter", name: "Dana Lee" };
  const em = { id: "p2", role: "EM", name: null };

  it("reads as a name with the role, or the role alone", () => {
    expect(participantText(dana)).toBe("Dana Lee (Recruiter)");
    expect(participantText(em)).toBe("EM");
    expect(participantOption(dana)).toBe("Dana Lee · Recruiter");
    expect(participantOption(em)).toBe("EM");
  });

  it('heads an interview as "With …", and says nothing for one with nobody', () => {
    expect(withParticipants([dana, { ...em, name: "Sam" }])).toBe("With Dana Lee (Recruiter), Sam (EM)");
    expect(withParticipants([])).toBeNull();
  });

  it("lists an application's people once each, in the order they first appear", () => {
    const app = application("a", {
      interviews: [
        { ...interview("i1", "2026-11-01T15:00:00Z", true), participants: [dana] },
        { ...interview("i2", "2026-11-02T15:00:00Z", true), participants: [em, dana] },
        interview("i3", "2026-11-03T15:00:00Z", false),
      ],
    });
    expect(applicationParticipants(app)).toEqual([dana, em]);
  });
});

describe("Unscheduled interviews (BIG-221)", () => {
  const tbd = (id: string, created_at: string): Interview => ({ ...interview(id, "", false), at: null, title: id, created_at });
  const past = { ...interview("past", "2026-11-02T15:00:00Z", true), created_at: "2026-11-01T10:00:00Z" };
  const ahead = { ...interview("ahead", "2026-12-01T15:00:00Z", false), created_at: "2026-11-03T10:00:00Z" };
  const first = tbd("first", "2026-10-30T10:00:00Z");
  const second = tbd("second", "2026-11-05T10:00:00Z");
  const onlyTbd = application("only-tbd", { is_waiting: false, interviews: [past, first] });
  const both = application("both", { is_waiting: false, interviews: [second, ahead, past, first] });

  it("are Unscheduled when they have no date, and Scheduled when they have one", () => {
    expect([isUnscheduled(first), isScheduled(first)]).toEqual([true, false]);
    expect([isUnscheduled(ahead), isScheduled(ahead)]).toEqual([false, true]);
  });

  it("come after every Scheduled interview, in the order added, with the last round numbers", () => {
    expect(both.interviews.toSorted(byInterviewOrder).map((i) => i.id)).toEqual(["past", "ahead", "first", "second"]);
    expect([past, ahead, first, second].map((i) => roundNumber(both, i))).toEqual([1, 2, 3, 4]);
    expect(upcomingInterviews(both).map((i) => i.id)).toEqual(["ahead", "first", "second"]);
  });

  it("are next only when nothing ahead is Scheduled", () => {
    expect(nextInterview(both)?.id).toBe("ahead");
    expect(nextInterview(onlyTbd)?.id).toBe("first");
    expect(nextScheduledInterview(both)?.id).toBe("ahead");
    expect(nextScheduledInterview(onlyTbd)).toBeNull();
  });

  it("show Next round · date TBD when they're all that's ahead, and Interview scheduled beside a Scheduled one", () => {
    expect(applicationProgress(onlyTbd)).toEqual({ id: "unscheduled", label: "Next round · date TBD" });
    expect(applicationProgress(both)).toEqual({ id: "scheduled", label: "Interview scheduled" });
    expect(getApplicationGroups([waiting, onlyTbd, both]).map((g) => [g.id, g.applications.map((a) => a.id)])).toEqual([
      ["scheduled", ["both"]],
      ["unscheduled", ["only-tbd"]],
      ["waiting", ["waiting"]],
    ]);
  });

  it("stay off the calendar, Next up and the upcoming list", () => {
    expect(getCalendarInterviews([onlyTbd, both]).map((d) => d.interview.id)).toEqual(["past", "past", "ahead"]);
    expect(getUpcoming([onlyTbd, both]).map((d) => d.interview.id)).toEqual(["ahead"]);
    expect(nextUp([onlyTbd])).toBeNull();
    expect(
      getUnscheduled([onlyTbd, both, { ...onlyTbd, id: "closed", status: "closed", outcome: "no_offer", cause: "rejected" }]).map(
        (d) => d.interview.id,
      ),
    ).toEqual(["first", "first", "second"]);
  });

  it("are never completed, so a Closed application's outcome leaves them out", () => {
    expect(outcomeSummary({ interviews: [past, first], applied_on: "2026-11-01", closed_on: null })).toBe("After 1 interview.");
  });

  it("get the takeaways that apply, and a completed interview's takeaway shows on one", () => {
    const lesson = { ...past, takeaway: "Lead with the decision." };
    const lumen = application("lumen", { company: "Lumen Bio", interviews: [lesson, first] });
    expect(prepTakeaways([lumen], lumen, first).map((t) => t.interview.id)).toEqual(["past"]);
    expect(takeawayShowsOn([lumen], lumen, lesson).map((t) => [t.rule, t.interview.id])).toEqual([["same_application", "first"]]);
    const other = application("other", { interviews: [{ ...tbd("elsewhere", "2026-11-04T10:00:00Z"), category: "technical" }] });
    expect(
      takeawayShowsOn([application("solo", { interviews: [lesson] }), other], application("solo", { interviews: [lesson] }), lesson),
    ).toEqual([expect.objectContaining({ rule: "same_category", interview: expect.objectContaining({ id: "elsewhere" }) })]);
  });
});

describe("Cancelled interviews (BIG-367)", () => {
  const tbd = (id: string, created_at: string): Interview => ({ ...interview(id, "", false), at: null, title: id, created_at });
  const past = { ...interview("past", "2026-11-02T15:00:00Z", true), created_at: "2026-11-01T10:00:00Z" };
  const ahead = { ...interview("ahead", "2026-12-01T15:00:00Z", false), created_at: "2026-11-03T10:00:00Z" };
  const never = { ...tbd("never", "2026-11-04T10:00:00Z"), cancelled: true };
  const calledOff = { ...ahead, id: "called-off", cancelled: true };
  const open = application("open", { is_waiting: false, interviews: [past, ahead, tbd("tbd", "2026-11-04T10:00:00Z")] });
  const closed = {
    ...open,
    status: "closed" as const,
    outcome: "no_offer" as const,
    cause: "withdrawn" as const,
    closed_on: "2026-11-10",
    interviews: [past, calledOff, never],
  };
  const now = new Date("2026-11-20T12:00:00Z");

  it("are over, never Scheduled or Unscheduled, whatever their date, and stay Cancelled once reopened", () => {
    expect(isOver(never)).toBe(true);
    expect(isOver(calledOff)).toBe(true);
    expect(isScheduled(calledOff)).toBe(false);
    expect(isUnscheduled(never)).toBe(false);
    const reopened = { ...closed, status: "active" as const, outcome: null, cause: null, closed_on: null };
    expect(nextInterview(reopened)).toBeNull();
    expect(applicationProgress(reopened)).toEqual({ id: "waiting", label: "Waiting" });
  });

  it("leave an Active application Applied when they're all it has", () => {
    const applied = application("applied", { interviews: [calledOff] });
    expect(applicationProgress(applied).id).toBe("applied");
  });

  it("are never ahead, keep their round number, and have their own section on the application page", () => {
    expect(upcomingInterviews(closed)).toEqual([]);
    expect(nextInterview(closed)).toBeNull();
    expect(roundNumber(closed, calledOff)).toBe(2);
    expect(roundNumber(closed, never)).toBe(3);
    expect(interviewSections(closed)).toEqual({ next: null, later: [], completed: [past], cancelled: [calledOff, never] });
    expect(interviewSections(open).cancelled).toEqual([]);
  });

  it("are left out of the outcome's count, the calendar and the Date TBD group", () => {
    expect(outcomeSummary(closed)).toBe("After 1 interview, 9 days from applying.");
    expect(getCalendarInterviews([closed]).map((d) => d.interview.id)).toEqual(["past"]);
    const active = { ...open, interviews: [past, calledOff, never] };
    expect(getCalendarInterviews([active]).map((d) => d.interview.id)).toEqual(["past"]);
    expect(getUpcoming([active])).toEqual([]);
    expect(getUnscheduled([active])).toEqual([]);
  });

  it("are not asked about again when an Active application is closed", () => {
    expect(interviewsToAsk(open, now).map((i) => i.id)).toEqual(["ahead", "tbd"]);
    expect(interviewsToAsk({ ...open, interviews: [past, calledOff, never] }, now)).toEqual([]);
    expect(interviewsToAsk(closed, now)).toEqual([]);
  });

  it("still carry their takeaway for next time over to later prep, as from the day the application ended", () => {
    const lesson = { ...never, category: "hiring_manager" as const, takeaway: "Ask about the team first." };
    const older = { ...interview("older", "2026-11-09T15:00:00Z", true), category: "hiring_manager" as const, takeaway: "Older." };
    const ended = { ...closed, interviews: [past, lesson] };
    const elsewhere = application("elsewhere", { interviews: [older] });
    const upcoming = { ...interview("upcoming", "2026-12-02T15:00:00Z", false), category: "hiring_manager" as const };
    const next = application("next", { interviews: [upcoming] });
    const apps = [ended, elsewhere, next];
    expect(prepTakeaways(apps, next, upcoming).map((t) => t.interview.id)).toEqual(["never"]);
    expect(takeawayShowsOn(apps, ended, lesson).map((t) => [t.rule, t.interview.id])).toEqual([["same_category", "upcoming"]]);
    expect(takeaways(ended).map((t) => t.from.id)).toEqual(["never"]);
  });
});

describe("causes", () => {
  it("pairs Accepted and Declined offer with an Offer, and every other cause with No offer", () => {
    expect(CAUSES.filter((cause) => causeOutcome(cause) === "offer")).toEqual(["accepted", "declined_offer"]);
  });

  it("names a Closed application by its cause, else its outcome", () => {
    expect(closedLabel({ outcome: "no_offer", cause: "position_filled" })).toBe("Position filled");
    expect(closedLabel({ outcome: "no_offer", cause: null })).toBe("No offer");
    expect(closedLabel({ outcome: "offer", cause: null })).toBe("Offer");
    expect(closedLabel({ outcome: null, cause: null })).toBeNull();
  });

  it("labels a Closed application's progress with its cause, or No offer", () => {
    expect(applicationProgress(application("a", { status: "closed", outcome: "no_offer" })).label).toBe("Closed · No offer");
  });
});

describe("parseInterviewCategory (BIG-356)", () => {
  it("reads a category from a URL, and nothing else", () => {
    expect(parseInterviewCategory("system_design")).toBe("system_design");
    expect(parseInterviewCategory("System design")).toBeNull();
    expect(parseInterviewCategory(null)).toBeNull();
  });
});
