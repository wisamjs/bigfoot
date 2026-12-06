import { describe, expect, it } from "vitest";
import { application, interview } from "@/test/applications";
import { pickNudge, type Nudge } from "@/lib/reports";
import type { Application } from "@/lib/applications";

// Today is Tuesday 10 November 2026 (src/test/clock.ts); this week runs from Monday 9 November.

/** `count` Completed interviews a week apart, from `from` (a month and day of 2026). */
function rounds(app: string, count: number, [month, day] = [9, 10]) {
  return Array.from({ length: count }, (_, i) =>
    interview(`${app}-${i}`, { at: new Date(Date.UTC(2026, month - 1, day + 7 * i, 15)).toISOString() }),
  );
}

const closed = (id: string, fields: Partial<Application>) =>
  application(id, {
    company: id,
    applied_on: "2026-09-01",
    status: "closed",
    outcome: "no_offer",
    cause: "rejected",
    is_waiting: false,
    ...fields,
  });

// One Offer in 4 Closed applications, so a weekly target of 2 with Booked; rounds a week apart, 5 gaps in all.
const history = [
  closed("Offer", { outcome: "offer", cause: null, interviews: rounds("offer", 3) }),
  closed("Alder", { interviews: rounds("alder", 2) }),
  closed("Birch", { interviews: rounds("birch", 3) }),
  closed("Cedar", {}),
];

// Applied last week and booked 20 days ahead, so the calendar isn't running dry.
const booked = application("booked", {
  company: "Booked",
  applied_on: "2026-11-05",
  interviews: [interview("b", { at: "2026-11-30T15:00:00Z", completed: false })],
});
// Waiting since round 1 on 5 October: 36 days, past twice the usual 7.
const fernway = application("fernway", {
  company: "Fernway",
  applied_on: "2026-09-28",
  interviews: rounds("fernway", 1, [10, 5]),
  waiting_since: null,
});
// Waiting since round 2 on 19 October: 22 days.
const kestrel = application("kestrel", {
  company: "Kestrel",
  applied_on: "2026-10-01",
  interviews: rounds("kestrel", 2, [10, 12]),
  waiting_since: null,
});
// Applied 6 October with no reply: past the 14 days that stand in for the usual wait.
const quiet = application("quiet", { company: "Quiet", applied_on: "2026-10-06" });
// Sent this week.
const sentToday = (id: string) => application(id, { applied_on: "2026-11-10" });

const today = new Date();
const kind = (apps: Application[]): Nudge["kind"] | null => pickNudge(apps, today)?.kind ?? null;

describe("nudge", () => {
  it("picks the dry-spell warning first, with the weekly target", () => {
    const nudge = pickNudge([...history, fernway, quiet, sentToday("new")], today);
    expect(nudge).toMatchObject({ kind: "dry-spell", target: { sent: 1 } });
  });

  it("gives the dry-spell warning no weekly target before the job seeker has an Offer", () => {
    expect(pickNudge([closed("Alder", {}), fernway], today)).toMatchObject({ kind: "dry-spell", target: null });
  });

  it("then the longest Gone quiet application", () => {
    const nudge = pickNudge([...history, booked, kestrel, fernway, quiet], today);
    expect(nudge).toMatchObject({ kind: "gone-quiet", application: { company: "Fernway" }, days: 36, round: 1, usually: 7 });
  });

  it("then the Ghosted applications, counted, with the usual wait they're past", () => {
    const nudge = pickNudge([...history, booked, quiet, { ...quiet, id: "quiet-2" }], today);
    expect(nudge).toEqual({ kind: "ghosted", count: 2, usual: expect.objectContaining({ firstReply: 14, fromHistory: false }) });
  });

  it("then the weekly target, while it isn't met this week", () => {
    expect(pickNudge([...history, booked], today)).toMatchObject({ kind: "weekly-target", target: { weekly: 2, sent: 0 } });
    expect(kind([...history, booked, sentToday("new")])).toBe("weekly-target");
    expect(kind([...history, booked, sentToday("new"), sentToday("newer")])).toBeNull();
  });

  it("is null when nothing applies", () => {
    expect(kind([booked])).toBeNull();
    expect(kind([])).toBeNull();
  });
});
