import { describe, expect, it } from "vitest";
import {
  count,
  DATE_TBD,
  dayTime,
  dayTimeOrTbd,
  dayTimeWithYear,
  dayWithYear,
  dotted,
  fullDay,
  fullDayWithYear,
  interviewCount,
  longWeekday,
  monthName,
  monthYear,
  relativeDays,
  shortDay,
  shortMonth,
  shortWeekday,
  time,
  timeZoneName,
  utcLongDate,
  weekdayDay,
  weekdayTime,
} from "./format";

// Local times: each format writes the viewer's own day, whatever time zone the tests run in.
const FRI = new Date(2026, 10, 20, 11, 0); // Fri, Nov 20, 2026, 11:00 AM

describe("dates", () => {
  it("writes each kind of day one way", () => {
    expect(shortDay(FRI)).toBe("Nov 20");
    expect(weekdayDay(FRI)).toBe("Fri, Nov 20");
    expect(fullDay(FRI)).toBe("Friday, November 20");
    expect(fullDayWithYear(FRI)).toBe("Friday, November 20, 2026");
    expect(dayWithYear(FRI)).toBe("Nov 20, 2026");
  });

  it("writes months and weekdays", () => {
    expect(monthYear(FRI)).toBe("November 2026");
    expect(monthName(FRI)).toBe("November");
    expect(shortMonth(FRI)).toBe("Nov");
    expect(shortWeekday(FRI)).toBe("Fri");
    expect(longWeekday(FRI)).toBe("Friday");
  });

  it("writes a day that names no moment the same in every time zone", () => {
    expect(utcLongDate(new Date("2026-11-28T00:00:00Z"))).toBe("November 28, 2026");
  });
});

describe("times", () => {
  it("writes a time on a 12-hour clock", () => {
    expect(time(FRI)).toBe("11:00 AM");
    expect(time(new Date(2026, 10, 20, 13, 30))).toBe("1:30 PM");
  });

  it("joins a moment's day and time with a dot", () => {
    expect(dayTime(FRI)).toBe("Fri, Nov 20 · 11:00 AM");
    expect(weekdayTime(FRI)).toBe("Fri 11:00 AM");
    expect(dayTimeWithYear(FRI)).toBe("Nov 20, 2026 · 11:00 AM");
  });

  it("keeps a moment near midnight on its own day", () => {
    const lastMinute = new Date(2026, 10, 20, 23, 59);
    expect(dayTime(lastMinute)).toBe("Fri, Nov 20 · 11:59 PM");
    const midnight = new Date(2026, 10, 21, 0, 0);
    expect(dayTime(midnight)).toBe("Sat, Nov 21 · 12:00 AM");
    expect(shortDay(midnight)).toBe("Nov 21");
  });

  it("writes Date TBD for an Unscheduled interview", () => {
    expect(dayTimeOrTbd(null)).toBe(DATE_TBD);
    expect(DATE_TBD).toBe("Date TBD");
    expect(dayTimeOrTbd(FRI.toISOString())).toBe("Fri, Nov 20 · 11:00 AM");
  });

  it("names the viewer's time zone", () => {
    expect(timeZoneName(FRI)).not.toBe("");
  });
});

describe("relativeDays", () => {
  it("says how far off a day is", () => {
    expect([0, 1, -1, 2, -26].map(relativeDays)).toEqual(["today", "tomorrow", "yesterday", "in 2 days", "26 days ago"]);
  });
});

describe("count", () => {
  it("groups thousands", () => {
    expect(count(12000)).toBe("12,000");
    expect(count(7)).toBe("7");
  });
});

describe("dotted", () => {
  it("leaves out the missing parts and their dots", () => {
    expect(dotted(["Notion", "Full-stack Engineer", "Fri, Nov 20"])).toBe("Notion · Full-stack Engineer · Fri, Nov 20");
    expect(dotted(["Notion", null, "", false, undefined])).toBe("Notion");
    expect(dotted([false, "Fri, Nov 20"])).toBe("Fri, Nov 20");
    expect(dotted([null, false])).toBe("");
  });
});

describe("interviewCount", () => {
  it("writes one interview, or many, with more when asked", () => {
    expect(interviewCount(1)).toBe("1 interview");
    expect(interviewCount(0)).toBe("0 interviews");
    expect(interviewCount(3)).toBe("3 interviews");
    expect(interviewCount(1, { more: true })).toBe("1 more interview");
    expect(interviewCount(2, { more: true })).toBe("2 more interviews");
  });
});
