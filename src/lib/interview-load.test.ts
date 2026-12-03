import { describe, expect, it } from "vitest";
import { getCompleted, getUpcoming, type Application, type Interview } from "@/lib/applications";
import { busyDayRates, busyDayTitle, interviewLoad } from "@/lib/interview-load";
import { application, interview } from "@/test/applications";
import { NOW } from "@/test/clock";

// The clock is frozen at Tuesday 10 November 2026, noon (src/test/clock.ts), so this week starts
// Monday 9 November. Local times: the tests check the viewer's own day, whatever time zone they run in.

let ids = 0;

/** An interview at a local day and hour of November 2026 (December past 30), completed when before NOW. */
function at(day: number, hour = 10, overrides: Partial<Interview> = {}): Interview {
  const date = new Date(2026, 10, day, hour);
  return interview(`i${ids++}`, { at: date.toISOString(), completed: date < NOW, ...overrides });
}

/** An Active application with these interviews. */
function active(...interviews: Interview[]): Application {
  return application(`a${ids++}`, { interviews });
}

/** A Closed application that passed every interview but its last: No offer, Rejected. */
function rejected(...interviews: Interview[]): Application {
  return application(`a${ids++}`, { interviews, status: "closed", outcome: "no_offer", cause: "rejected" });
}

function load(apps: Application[]) {
  return interviewLoad(getUpcoming(apps), getCompleted(apps), NOW);
}

/**
 * A record that passes less on busy days: on October's two-interview days, 2 of 6 passed; on its
 * one-interview days, 5 of 6.
 */
function worseOnBusyDays(): Application[] {
  return [
    rejected(at(-26, 9)), // Oct 5: two not passed
    rejected(at(-26, 14)),
    rejected(at(-25, 9), at(-25, 14)), // Oct 6: one passed, one not
    rejected(at(-24, 9), at(-24, 14)), // Oct 7: one passed, one not
    // One a day: five passed, the last unknown while Active, then one not passed.
    active(at(-20), at(-19), at(-18), at(-17), at(-16), at(-15)),
    rejected(at(-12)),
  ];
}

describe("interviewLoad", () => {
  it("is null with no Scheduled interview in the four weeks", () => {
    expect(load([])).toBeNull();
    expect(load([active(at(37))])).toBeNull(); // Dec 7, the fifth week
    expect(load([active(at(12, 10, { at: null, completed: false }))])).toBeNull(); // Unscheduled
  });

  it("counts this week, Monday first, and the next three", () => {
    const loaded = load([active(at(11), at(16)), active(at(20), at(30)), active(at(9, 9))]);
    expect(loaded?.weeks.map(({ label, count }) => [label, count])).toEqual([
      ["This week", 1], // Nov 9's 9:00 is past, so not Scheduled ahead
      ["Nov 16", 2],
      ["Nov 23", 0],
      ["Nov 30", 1],
    ]);
  });

  it("leaves out a Closed application's interviews", () => {
    expect(load([application("c", { status: "closed", outcome: "offer", interviews: [at(12)] })])).toBeNull();
  });

  it("warns of the soonest busy day when the job seeker passes less on such days, naming its weekday this week", () => {
    const busyDay = load([...worseOnBusyDays(), active(at(12, 10)), active(at(12, 15)), active(at(18)), active(at(18, 15))])?.busyDay;
    expect(busyDay).toEqual({ day: "Thursday", count: 2, busy: { passed: 2, known: 6 }, single: { passed: 5, known: 6 } });
    expect(busyDayTitle(busyDay!)).toBe("Two on Thursday");
    expect(busyDayRates(busyDay!)).toBe("On two-interview days you passed 2 of 6. On one-interview days, 5 of 6.");
  });

  it("names the date of a busy day beyond this week", () => {
    const busyDay = load([...worseOnBusyDays(), active(at(18)), active(at(18, 15)), active(at(18, 17))])?.busyDay;
    expect(busyDay && busyDayTitle(busyDay)).toBe("Three on Nov 18");
  });

  it("counts days in the job seeker's own time zone", () => {
    // 23:30 and 00:30 local are two days, wherever the tests run.
    expect(load([...worseOnBusyDays(), active(at(12, 23)), active(at(13, 0))])?.busyDay).toBeNull();
  });

  it("doesn't warn when the job seeker does as well on busy days", () => {
    const evenRecord = [
      rejected(at(-26, 9)), // one-interview days: 0 of 5
      rejected(at(-25, 9)),
      rejected(at(-24, 9)),
      rejected(at(-23, 9)),
      rejected(at(-22, 9)),
      rejected(at(-20, 9), at(-20, 14)), // busy days: 3 of 6
      rejected(at(-19, 9), at(-19, 14)),
      rejected(at(-18, 9), at(-18, 14)),
    ];
    const loaded = load([...evenRecord, active(at(12)), active(at(12, 15))]);
    expect(loaded?.weeks[0].count).toBe(2);
    expect(loaded?.busyDay).toBeNull();
  });

  it("doesn't warn with fewer than 5 known interviews on either side", () => {
    const fewBusy = [rejected(at(-20, 9)), rejected(at(-20, 14)), active(at(-10), at(-9), at(-8), at(-7), at(-6))];
    expect(load([...fewBusy, active(at(12)), active(at(12, 15))])?.busyDay).toBeNull();
  });
});
