import { addDays } from "date-fns";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getUnscheduled, getUpcoming, hasInterviewNotes, isScheduled, OUTCOMES } from "@/lib/applications";
import { DEMO_USER, demoData, localDay, moveForward } from "@/lib/demo-data";
import { demoJourney, demoView } from "@/lib/demo-views";
import { roundsReached, upcomingJourneyInterviews } from "@/lib/journey";
import { repeatedQuestions } from "@/lib/repeated-questions";
import { getReports, needsNudge, offerForecast, pickNudge } from "@/lib/reports";
import { hasWhatsHelping, whatsHelping } from "@/lib/whats-helping";
import { whichRolesReply } from "@/lib/which-roles-reply";

const ZONE = process.env.TZ;
afterEach(() => {
  process.env.TZ = ZONE;
});

/** `parts` as a local time in `zone`, with the clock set to it. */
function moment(zone: string, ...parts: [number, number, number, number, number]): Date {
  process.env.TZ = zone;
  const now = new Date(...parts);
  vi.setSystemTime(now);
  return now;
}

// The times of day and zones where a day boundary could leave a card empty: Toronto, Pitcairn
// (UTC−8 all year), and Brisbane (UTC+10 all year).
const MOMENTS: [name: string, now: () => Date][] = [
  ["just after midnight", () => moment("America/Toronto", 2026, 10, 10, 0, 5)],
  ["late in the evening", () => moment("America/Toronto", 2026, 10, 10, 23, 40)],
  ["on a month's last day", () => moment("America/Toronto", 2026, 10, 30, 15, 0)],
  ["at UTC−8", () => moment("Pacific/Pitcairn", 2026, 10, 10, 21, 0)],
  ["at UTC+10", () => moment("Australia/Brisbane", 2026, 10, 10, 7, 30)],
];

describe.each(MOMENTS)("demoData, made %s (BIG-216)", (_, at) => {
  function made() {
    const now = at();
    const view = demoView(demoData(now), now);
    return { now, data: demoData(now), apps: view.applications, today: localDay(now) };
  }

  it("has an Interview later today or tomorrow, and more over the next 2 weeks", () => {
    const { now, apps } = made();
    const upcoming = getUpcoming(apps);
    expect(new Date(upcoming[0].interview.at).getTime()).toBeGreaterThan(now.getTime());
    expect(localDay(new Date(upcoming[0].interview.at)) <= localDay(addDays(now, 1))).toBe(true);
    const twoWeeks = upcoming.filter(({ interview }) => localDay(new Date(interview.at)) <= localDay(addDays(now, 14)));
    expect(twoWeeks.length).toBeGreaterThanOrEqual(4);
  });

  it("has an Unscheduled interview and a Cancelled one", () => {
    const { apps } = made();
    expect(getUnscheduled(apps)).toHaveLength(1);
    expect(apps.flatMap((app) => app.interviews).filter((i) => i.cancelled)).toHaveLength(1);
  });

  it("has Interviews completed yesterday and earlier this week, with notes", () => {
    const { now, apps } = made();
    const completed = apps.flatMap((app) => app.interviews).filter((i) => i.completed && isScheduled(i) && hasInterviewNotes(i));
    const days = completed.map((i) => localDay(new Date(i.at!)));
    expect(days).toContain(localDay(addDays(now, -1)));
    expect(days.some((d) => d < localDay(addDays(now, -1)) && d >= localDay(addDays(now, -7)))).toBe(true);
  });

  it("has an Offer, closed applications with every Outcome and several Causes, and an application with several Rounds", () => {
    const { apps } = made();
    expect(apps.some((app) => app.outcome === "offer")).toBe(true);
    const closed = apps.filter((app) => app.status === "closed");
    expect(new Set(closed.map((app) => app.outcome))).toEqual(new Set(OUTCOMES));
    expect(new Set(closed.map((app) => app.cause).filter(Boolean)).size).toBeGreaterThanOrEqual(3);
    expect(Math.max(...apps.map((app) => app.interviews.length))).toBeGreaterThanOrEqual(4);
  });

  it("is Waiting for a few days and for a few weeks, with one Gone quiet and two Ghosted, which Need a nudge", () => {
    const { now, apps } = made();
    const waits = apps.flatMap((app) => (app.is_waiting && app.waiting_since ? [app.waiting_since] : []));
    expect(waits.some((since) => since >= localDay(addDays(now, -7)))).toBe(true);
    expect(waits.some((since) => since <= localDay(addDays(now, -14)))).toBe(true);
    const kinds = needsNudge(apps, now).nudges.map((row) => row.kind);
    expect(kinds.filter((kind) => kind === "gone-quiet")).toHaveLength(1);
    expect(kinds.filter((kind) => kind === "ghosted")).toHaveLength(2);
  });

  it("applied over 8 weeks, from several Sources", () => {
    const { now, apps } = made();
    const applied = apps
      .map((app) => app.applied_on)
      .filter((d): d is string => d !== null)
      .toSorted();
    expect(applied[0] <= localDay(addDays(now, -49))).toBe(true);
    expect(applied.at(-1)).toBe(localDay(now));
    expect(new Set(apps.map((app) => app.source)).size).toBeGreaterThanOrEqual(3);
  });

  it("has Postings, one with a link, 2 Access tokens, and 1 Share link, none expired", () => {
    const { now, data } = made();
    const view = demoView(data, now);
    expect(data.postings.filter((posting) => posting.posting_url)).toHaveLength(1);
    expect(view.accessTokens.map((token) => token.expired)).toEqual([false, false]);
    expect(view.shareLinks.map((link) => link.expired)).toEqual([false]);
  });

  it("leaves no card empty on Home, Reports, or the Journey", () => {
    const { now, apps } = made();
    expect(pickNudge(apps, now)).not.toBeNull();
    const reports = getReports(apps, "90d", now);
    expect(reports.passRates.rows.length).toBeGreaterThan(0);
    expect(reports.weeks.some((week) => week.count > 0)).toBe(true);
    expect(offerForecast(apps, now)?.chances.length).toBeGreaterThan(0);
    expect(hasWhatsHelping(whatsHelping(apps))).toBe(true);
    expect(whichRolesReply(apps, now).gaps.length).toBeGreaterThan(0);
    expect(repeatedQuestions(apps).length).toBeGreaterThan(0);
    const journey = demoJourney(apps, DEMO_USER.name);
    expect(upcomingJourneyInterviews(journey.applications, now).length).toBeGreaterThan(0);
    expect(roundsReached(journey.applications).length).toBeGreaterThan(0);
  });
});

describe("moveForward (BIG-216)", () => {
  it("moves every date the days since the data was made, so a later visit still has its interviews ahead", () => {
    const now = moment("America/Toronto", 2026, 10, 10, 12, 0);
    const data = { ...demoData(now), opened: { demoFamily: "2026-11-09T12:00:00.000Z" } };
    const moved = moveForward(data, 3);
    expect(moved.madeOn).toBe("2026-11-13");
    const app = data.applications.find((a) => a.interviews.length > 0 && a.closed_on === null)!;
    const after = moved.applications.find((a) => a.id === app.id)!;
    expect(after.applied_on).toBe(localDay(addDays(new Date(`${app.applied_on}T00:00`), 3)));
    expect(new Date(after.interviews[0].created_at).getTime() - new Date(app.interviews[0].created_at).getTime()).toBe(3 * 86_400_000);
    expect(moved.postings[0].created_at).not.toBe(data.postings[0].created_at);
    expect(moved.accessTokens[0].expires_at).not.toBe(data.accessTokens[0].expires_at);
    expect(moved.accessTokens[1].last_used_at).toBeNull();
    expect(moved.shareLinks[0].last_opened_at).not.toBe(data.shareLinks[0].last_opened_at);
    expect(moved.opened).toEqual({ demoFamily: "2026-11-12T12:00:00.000Z" });
  });

  it("keeps a closed application's day closed, and an Unscheduled interview unscheduled", () => {
    const now = moment("America/Toronto", 2026, 10, 10, 12, 0);
    const data = demoData(now);
    const moved = moveForward(data, 1);
    const closed = data.applications.find((a) => a.closed_on)!;
    expect(moved.applications.find((a) => a.id === closed.id)!.closed_on).toBe(localDay(addDays(new Date(`${closed.closed_on}T00:00`), 1)));
    const unscheduledAt = moved.applications.flatMap((a) => a.interviews).filter((i) => i.at === null);
    expect(unscheduledAt).toHaveLength(1);
  });
});
