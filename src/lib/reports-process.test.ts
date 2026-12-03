import { describe, expect, it } from "vitest";
import { application, interview, NO_HISTORY } from "@/test/applications";
import {
  categoryPassRate,
  gapDaysText,
  offerChance,
  offerChanceText,
  offerForecast,
  processTimeline,
  thisProcess,
  timelineText,
  type OfferChance,
  type UsualWait,
} from "@/lib/reports";
import type { Application, InterviewCategory } from "@/lib/applications";

// Today is Tuesday 10 November 2026 (src/test/clock.ts).
const today = new Date();

/** A Completed interview of `app` on a day of 2026 (month, day), booked `booked` days before it. */
function done(app: string, n: number, [month, day]: [number, number], category: InterviewCategory = "technical", booked?: number) {
  const at = new Date(2026, month - 1, day, 11);
  return interview(`${app}-${n}`, {
    application_id: app,
    category,
    at: at.toISOString(),
    created_at: booked === undefined ? "" : new Date(2026, month - 1, day - booked, 9).toISOString(),
  });
}

const closed = (id: string, fields: Partial<Application>) =>
  application(id, { applied_on: "2026-08-01", status: "closed", outcome: "no_offer", cause: "rejected", is_waiting: false, ...fields });

/** `count` Completed interviews a week apart from September 1, in `categories` order. */
function rounds(app: string, categories: InterviewCategory[]) {
  return categories.map((category, i) => done(app, i, [9, 1 + 7 * i], category));
}

// Round 2 reached by 4 Closed ones: the Offer, and Alder, Birch, Cedar, of which Alder and Cedar got
// past round 2. System design: passed once (the Offer's), not passed twice (Birch's and Cedar's, each last).
const offer = closed("offer", { outcome: "offer", cause: null, interviews: rounds("offer", ["recruiter", "system_design", "technical"]) });
const alder = closed("alder", { interviews: rounds("alder", ["recruiter", "technical", "technical"]) });
const birch = closed("birch", { interviews: rounds("birch", ["recruiter", "system_design"]) });
const cedar = closed("cedar", { interviews: rounds("cedar", ["recruiter", "technical", "system_design"]) });
const withdrawn = closed("withdrawn", { cause: "withdrawn", interviews: rounds("withdrawn", ["recruiter", "technical"]) });

const scheduled = (id: string, at: string | null, category: InterviewCategory = "system_design") =>
  interview(id, { application_id: "dune", category, at, completed: false, created_at: "2026-11-01T09:00:00Z" });

/** Applied Oct 20, replied Oct 26 (booked 3 days before Oct 29), rounds Oct 29 and Nov 5, System design Nov 12. */
const dune = application("dune", {
  applied_on: "2026-10-20",
  is_waiting: false,
  waiting_since: null,
  interviews: [done("dune", 0, [10, 29], "recruiter", 3), done("dune", 1, [11, 5]), scheduled("dune-next", "2026-11-12T15:00:00Z")],
});

const history = [offer, alder, birch, cedar, withdrawn, dune];

describe("offer chance", () => {
  it("is the offer forecast's chance, with how many got past the round and ended in an Offer", () => {
    const chance = offerChance(history, dune);
    expect(chance).toEqual({ reached: 4, past: 3, offers: 1, chance: 0.25, round: 2 });
    expect(offerForecast(history, today)!.chances.find((c) => c.application.id === "dune")!.chance).toBe(chance!.chance);
  });

  it("counts round 3 or later as round 3", () => {
    const far = application("far", { interviews: rounds("far", ["recruiter", "technical", "technical", "technical"]) });
    expect(offerChance([offer, alder, cedar, far], far)).toMatchObject({ round: 3, reached: 3, past: 1, offers: 1 });
  });

  it("is null for a Closed application, before any Completed interview, before any Offer, or too early to tell", () => {
    expect(offerChance(history, offer)).toBeNull();
    expect(offerChance(history, { ...dune, interviews: [scheduled("next", null)] })).toBeNull();
    expect(offerChance([alder, birch, cedar, dune], dune)).toBeNull();
    expect(offerChance([offer, alder, dune], dune)).toBeNull();
  });
});

describe("offer chance text", () => {
  const text = (fields: Partial<OfferChance>) => offerChanceText({ chance: 0, round: 3, reached: 6, past: 3, offers: 1, ...fields });

  it("splits the chance into getting past the round and ending in an Offer", () => {
    expect(text({})).toBe("You get past round 3 half the time, and 1 in 3 of those end in an Offer.");
    expect(text({ reached: 11, past: 5, offers: 2 })).toBe(
      "You get past round 3 about half the time, and 2 in 5 of those end in an Offer.",
    );
    expect(text({ reached: 9, past: 5, offers: 3 })).toBe("You get past round 3 about 3 in 5 times, and 3 in 5 of those end in an Offer.");
    expect(text({ reached: 5, past: 4, offers: 1 })).toBe("You get past round 3 4 in 5 times, and 1 in 4 of those end in an Offer.");
    expect(text({ reached: 30, past: 2, offers: 1 })).toBe("You get past round 3 about 1 in 10 times, and half of those end in an Offer.");
  });

  it("says every time, all, and none as they are", () => {
    expect(text({ reached: 3, past: 3, offers: 3 })).toBe("You get past round 3 every time, and all of those end in an Offer.");
    expect(text({ past: 2, offers: 0 })).toBe("You get past round 3 1 in 3 times, and none of those has ended in an Offer.");
    expect(text({ past: 0, offers: 0 })).toBe("You haven’t got past round 3 before.");
  });
});

describe("category pass rate", () => {
  it("is a category's passed and known interviews once 3 are known", () => {
    expect(categoryPassRate(history, "system_design")).toEqual({ category: "system_design", passed: 1, known: 3 });
    expect(categoryPassRate(history, "hiring_manager")).toBeNull();
  });
});

describe("this process", () => {
  it("has the chance and the next interview's category record", () => {
    expect(thisProcess(history, dune)).toEqual({
      chance: offerChance(history, dune),
      nextUp: { category: "system_design", passed: 1, known: 3 },
    });
  });

  it("leaves out Next up without an interview ahead, or a category with too few known", () => {
    const waiting = { ...dune, interviews: dune.interviews.filter((i) => i.completed) };
    expect(thisProcess(history, waiting)!.nextUp).toBeNull();
    const behavioural = { ...dune, interviews: [...waiting.interviews, scheduled("other", null, "culture")] };
    expect(thisProcess(history, behavioural)!.nextUp).toBeNull();
  });

  it("is null for an application with no Completed interview", () => {
    expect(thisProcess(history, application("new"))).toBeNull();
    expect(thisProcess(history, { ...dune, interviews: [scheduled("only", null)] })).toBeNull();
  });
});

const USUAL: UsualWait = { firstReply: 9, fromHistory: true, betweenRounds: 5 };

describe("process timeline", () => {
  it("runs from Applied through each round to the next interview, the first gap the days to a first reply", () => {
    expect(processTimeline(dune, USUAL, today)).toEqual({
      steps: [
        { label: "Applied", when: "Oct 20", ahead: false },
        { label: "Round 1", when: "Oct 29", ahead: false },
        { label: "Round 2", when: "Nov 5", ahead: false },
        { label: "Round 3", when: "Nov 12", ahead: true },
      ],
      gaps: [
        { label: "First reply", days: 6, usually: "you usually wait 9", quiet: false },
        { label: "Round 1 → 2", days: 7, usually: null, quiet: false },
        { label: "Round 2 → 3", days: 7, usually: null, quiet: false },
      ],
    });
  });

  it("counts from applying to round 1 when the first reply isn't known, and leaves out the usual wait without history", () => {
    const unbooked = { ...dune, interviews: dune.interviews.map((i) => ({ ...i, created_at: "" })) };
    expect(processTimeline(unbooked, NO_HISTORY, today).gaps[0]).toEqual({ label: "To round 1", days: 9, usually: null, quiet: false });
    expect(processTimeline(dune, NO_HISTORY, today).gaps[0].usually).toBeNull();
  });

  it("ends at Date TBD for an Unscheduled interview ahead, with no days", () => {
    const tbd = { ...dune, interviews: [...dune.interviews.filter((i) => i.completed), scheduled("tbd", null)] };
    const { steps, gaps } = processTimeline(tbd, USUAL, today);
    expect(steps.at(-1)).toEqual({ label: "Round 3", when: "Date TBD", ahead: true });
    expect(gaps.at(-1)).toEqual({ label: "Round 2 → 3", days: null, usually: null, quiet: false });
  });

  it("ends at Today while Waiting, Gone quiet past twice the usual gap", () => {
    const waiting: Application = { ...dune, is_waiting: true, waiting_since: null, interviews: dune.interviews.filter((i) => i.completed) };
    const { steps, gaps } = processTimeline(waiting, USUAL, today);
    expect(steps.at(-1)).toEqual({ label: "Today", when: null, ahead: true });
    expect(gaps.at(-1)).toEqual({ label: "Since round 2", days: 5, usually: null, quiet: false });
    const quiet = processTimeline(waiting, { ...USUAL, betweenRounds: 2 }, today).gaps.at(-1);
    expect(quiet).toEqual({ label: "Since round 2", days: 5, usually: "usually 2", quiet: true });
  });

  it("can't count the days since the last round before today is known", () => {
    const waiting = { ...dune, is_waiting: true, interviews: dune.interviews.filter((i) => i.completed) };
    expect(processTimeline(waiting, USUAL, null).gaps.at(-1)).toEqual({ label: "Since round 2", days: null, usually: null, quiet: false });
  });

  it("ends a Closed application at its outcome, counted to its closed date when it has one", () => {
    const { steps, gaps } = processTimeline({ ...cedar, closed_on: "2026-09-20" }, USUAL, today);
    expect(steps.at(-1)).toEqual({ label: "Rejected", when: "Sep 20", ahead: false });
    expect(gaps.at(-1)).toEqual({ label: "Round 3 → Rejected", days: 5, usually: null, quiet: false });
    const offered = processTimeline(offer, USUAL, today);
    expect(offered.steps.at(-1)).toEqual({ label: "Offer", when: null, ahead: false });
    expect(offered.gaps.at(-1)!.days).toBeNull();
    const ended = processTimeline({ ...cedar, outcome: null, cause: null }, USUAL, today);
    expect(ended.steps.at(-1)!.label).toBe("Closed");
  });

  it("is Applied alone before any Completed interview", () => {
    expect(processTimeline(application("new"), USUAL, today)).toEqual({
      steps: [{ label: "Applied", when: "Nov 1", ahead: false }],
      gaps: [],
    });
  });
});

describe("timeline text", () => {
  it("lists each step and the days between, as a screen reader hears them", () => {
    const waiting = { ...dune, is_waiting: true, waiting_since: null, interviews: dune.interviews.filter((i) => i.completed) };
    expect(timelineText(processTimeline(waiting, { ...USUAL, betweenRounds: 2 }, today))).toEqual([
      "Applied, Oct 20",
      "First reply: 6 days, you usually wait 9",
      "Round 1, Oct 29",
      "Round 1 to 2: 7 days",
      "Round 2, Nov 5",
      "Since round 2: 5 days quiet, usually 2",
      "Today",
    ]);
  });

  it("names a gap alone when its days can't be counted", () => {
    const tbd = { ...dune, interviews: [...dune.interviews.filter((i) => i.completed), scheduled("tbd", null)] };
    expect(timelineText(processTimeline(tbd, USUAL, today)).slice(-2)).toEqual(["Round 2 to 3", "Round 3, Date TBD"]);
  });

  it("writes a gap's days, quiet when Gone quiet", () => {
    expect(gapDaysText({ label: "", days: 1, usually: null, quiet: false })).toBe("1 day");
    expect(gapDaysText({ label: "", days: 15, usually: "usually 7", quiet: true })).toBe("15 days quiet");
    expect(gapDaysText({ label: "", days: null, usually: null, quiet: false })).toBeNull();
  });
});
