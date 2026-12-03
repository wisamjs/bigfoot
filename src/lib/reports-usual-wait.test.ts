import { describe, expect, it } from "vitest";
import { NOW } from "@/test/clock";
import { application, interview } from "@/test/applications";
import { getReports, ghostedDays, ghostedIn, isGhosted, needsNudge, usualWait } from "@/lib/reports";
import type { Application, Interview } from "@/lib/applications";

// Today is Tuesday 10 November 2026 (src/test/clock.ts). Times are local, so days count the same in
// every time zone.

/** A local noon `days` after 1 October 2026. */
function oct(days: number): string {
  const day = new Date(2026, 9, 1 + days, 12);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}T12:00`;
}

function talk(id: string, at: string, fields: Partial<Interview> = {}): Interview {
  return interview(id, { at, created_at: at, completed: true, ...fields });
}

/** Applied 1 October, first replied `days` later, now Closed, so it is never Gone quiet itself. */
function replied(id: string, days: number): Application {
  return application(id, {
    applied_on: "2026-10-01",
    status: "closed",
    outcome: "no_offer",
    cause: "rejected",
    closed_on: "2026-11-01",
    is_waiting: false,
    waiting_since: null,
    interviews: [talk(`${id}-1`, oct(days))],
  });
}

/** Active, Applied with no interviews, `days` before today. */
function applied(id: string, days: number): Application {
  const on = new Date(2026, 10, 10 - days);
  const appliedOn = `${on.getFullYear()}-${String(on.getMonth() + 1).padStart(2, "0")}-${String(on.getDate()).padStart(2, "0")}`;
  return application(id, { company: id, applied_on: appliedOn, waiting_since: appliedOn });
}

/** Active, Waiting since its last of interviews on these days after 1 October. */
function waiting(id: string, days: number[]): Application {
  const interviews = days.map((day, i) => talk(`${id}-${i}`, oct(day)));
  return application(id, { company: id, applied_on: "2026-10-01", interviews, waiting_since: interviews.at(-1)!.at });
}

describe("The usual wait for a first reply", () => {
  it("is 14 days with 4 heard-back applications, however long they took", () => {
    const four = [2, 3, 4, 30].map((days, i) => replied(`r${i}`, days));
    expect(usualWait(four)).toMatchObject({ firstReply: 14, fromHistory: false });
    expect(isGhosted(applied("Oak", 14), usualWait(four), NOW)).toBe(false);
    expect(isGhosted(applied("Oak", 15), usualWait(four), NOW)).toBe(true);
  });

  it("is the time 9 in 10 first replies came within, from 5 heard-back applications", () => {
    const five = [2, 3, 4, 5, 20].map((days, i) => replied(`r${i}`, days));
    expect(usualWait(five)).toMatchObject({ firstReply: 20, fromHistory: true });
    expect(isGhosted(applied("Oak", 20), usualWait(five), NOW)).toBe(false);
    expect(isGhosted(applied("Oak", 21), usualWait(five), NOW)).toBe(true);
    const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 40].map((days, i) => replied(`r${i}`, days));
    expect(usualWait(ten).firstReply).toBe(9);
  });

  it("counts a closed date for one that closed without an interview, but not No response", () => {
    const rejected = (id: string, closedOn: string) =>
      application(id, { applied_on: "2026-10-01", status: "closed", outcome: "no_offer", cause: "rejected", closed_on: closedOn });
    const silent = application("silent", {
      applied_on: "2026-09-01",
      status: "closed",
      outcome: "no_offer",
      cause: "no_response",
      closed_on: "2026-11-01",
    });
    const apps = [replied("a", 2), replied("b", 3), replied("c", 4), rejected("d", "2026-10-06"), rejected("e", "2026-10-11"), silent];
    expect(usualWait(apps)).toMatchObject({ firstReply: 10, fromHistory: true });
  });

  it("leaves out interviews added after their own date, entered in bulk", () => {
    const bulk = application("bulk", {
      applied_on: "2026-10-01",
      interviews: [talk("bulk-1", oct(3), { created_at: oct(30) })],
    });
    const apps = [replied("a", 2), replied("b", 3), replied("c", 4), replied("d", 5), bulk];
    expect(usualWait(apps)).toMatchObject({ firstReply: 14, fromHistory: false });
    // An interview added on its own day, before its time, counts.
    const onTime = application("on-time", { applied_on: "2026-10-01", interviews: [talk("on-time-1", oct(6), { created_at: oct(5) })] });
    expect(usualWait([...apps, onTime])).toMatchObject({ firstReply: 5, fromHistory: true });
    // The days-to-a-first-reply card leaves it out too.
    expect(getReports([bulk], "all", NOW).replies).toEqual([]);
  });
});

describe("The usual gap between rounds", () => {
  it("is the middle gap between consecutive Completed interviews, from 3 gaps", () => {
    expect(usualWait([waiting("a", [0, 7]), waiting("b", [0, 5, 14])]).betweenRounds).toBe(7);
    expect(usualWait([waiting("a", [0, 7, 9, 30])]).betweenRounds).toBe(7);
    expect(usualWait([waiting("a", [0, 7]), waiting("b", [0, 5])]).betweenRounds).toBeNull();
  });

  it("leaves out interviews not Completed", () => {
    const later = application("later", {
      interviews: [talk("l1", oct(0)), talk("l2", oct(4)), talk("l3", oct(8)), interview("l4", { at: null, completed: false })],
    });
    expect(usualWait([later]).betweenRounds).toBeNull();
  });
});

describe("Needs a nudge", () => {
  // Gaps of 7, 7, and 7 days: Gone quiet after more than 14 days.
  const history = [
    replied("h1", 3),
    replied("h2", 4),
    application("h3", { ...replied("h3", 1), interviews: [0, 7, 14, 21].map((d, i) => talk(`h3-${i}`, oct(d))) }),
  ];

  it("lists Gone quiet applications, then Ghosted ones, each longest wait first", () => {
    const fernway = waiting("Fernway", [20, 25]); // Last interview 26 October: 15 days.
    const birch = waiting("Birch", [30, 34]); // 4 November: 6 days, not past 14.
    const apps = [...history, fernway, birch, applied("Quarry", 31), applied("Parcel", 34), applied("Orbital", 30)];
    const { usual, nudges } = needsNudge(apps, NOW);
    // First replies in 0, 3, 4, 20 (Fernway), and 30 days (Birch): 9 in 10 within 30.
    expect(usual).toEqual({ firstReply: 30, fromHistory: true, betweenRounds: 7 });
    expect(nudges.map((n) => [n.kind, n.application.company, n.days])).toEqual([
      ["gone-quiet", "Fernway", 15],
      ["ghosted", "Parcel", 34],
      ["ghosted", "Quarry", 31],
    ]);
    expect(nudges[0]).toMatchObject({ round: 2, usually: 7 });
  });

  it("has no Gone quiet with fewer than 3 gaps between rounds", () => {
    expect(needsNudge([waiting("Fernway", [0, 5])], NOW).nudges).toEqual([]);
  });

  it("leaves out Closed applications and ones with an interview ahead", () => {
    const closed = { ...applied("Closed", 40), status: "closed" as const, outcome: "no_offer" as const, is_waiting: false };
    const ahead = application("Ahead", {
      applied_on: "2026-09-01",
      is_waiting: false,
      waiting_since: null,
      interviews: [interview("next", { at: "2026-11-20T12:00", completed: false })],
    });
    expect(needsNudge([...history, closed, ahead], NOW).nudges).toEqual([]);
  });
});

describe("Ghosted in the applications list (BIG-352)", () => {
  it("is past 14 days with fewer than 5 heard back, from every application", () => {
    const apps = [replied("r0", 2), replied("r1", 3), applied("Fresh", 14), applied("Stale", 15), waiting("Talked", [0])];
    const ghosted = ghostedIn(apps, NOW);
    expect(apps.filter(ghosted).map((app) => app.company)).toEqual(["Stale"]);
    expect(ghostedDays(apps[3], usualWait(apps), NOW)).toBe(15);
    expect(ghostedDays(apps[2], usualWait(apps), NOW)).toBeNull();
  });

  it("follows the usual wait once 5 have heard back", () => {
    const five = [2, 3, 4, 5, 20].map((days, i) => replied(`r${i}`, days));
    const ghosted = ghostedIn([...five, applied("Oak", 20), applied("Elm", 21)], NOW);
    expect([applied("Oak", 20), applied("Elm", 21)].map(ghosted)).toEqual([false, true]);
  });
});
