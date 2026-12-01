import { describe, expect, it } from "vitest";
import { dayKey, groupByDay, monthOffset, monthParam, monthStart, monthWeeks, weekOf } from "./calendar";

describe("monthWeeks", () => {
  it("starts weeks on Monday and pads with neighbouring days", () => {
    // November 2026 starts on a Sunday and ends on a Monday.
    const weeks = monthWeeks(new Date(2026, 10, 1));
    expect(weeks).toHaveLength(6);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0][0].key).toBe("2026-10-26");
    expect(weeks[0][0].date.getDay()).toBe(1);
    expect(weeks[0][6]).toMatchObject({ key: "2026-11-01", inMonth: true });
    expect(weeks[5][0]).toMatchObject({ key: "2026-11-30", inMonth: true });
    expect(weeks[5][6]).toMatchObject({ key: "2026-12-06", inMonth: false });
  });

  it("needs no padding for a month that starts on Monday", () => {
    // February 2027 starts on a Monday and has exactly four weeks.
    const weeks = monthWeeks(new Date(2027, 1, 1));
    expect(weeks).toHaveLength(4);
    expect(weeks.flat().every((d) => d.inMonth)).toBe(true);
  });
});

describe("monthStart", () => {
  it("moves across years in both directions", () => {
    const today = new Date(2026, 10, 12, 15, 30);
    expect(dayKey(monthStart(today, 0))).toBe("2026-11-01");
    expect(dayKey(monthStart(today, 2))).toBe("2027-01-01");
    expect(dayKey(monthStart(today, -11))).toBe("2025-12-01");
  });
});

describe("groupByDay", () => {
  it("buckets by local day, each day in time order", () => {
    const late = new Date(2026, 10, 16, 23, 30).toISOString();
    const early = new Date(2026, 10, 16, 9, 0).toISOString();
    const next = new Date(2026, 10, 17, 0, 15).toISOString();
    const days = groupByDay(
      [
        { id: "late", at: late },
        { id: "next", at: next },
        { id: "early", at: early },
      ],
      (item) => item.at,
    );
    expect([...days.keys()]).toEqual(["2026-11-16", "2026-11-17"]);
    expect(days.get("2026-11-16")?.map((a) => a.id)).toEqual(["early", "late"]);
  });
});

describe("monthParam and monthOffset", () => {
  const today = new Date(2026, 10, 22); // 22 November 2026

  it("writes a month as YYYY-MM", () => {
    expect(monthParam(monthStart(today, 1))).toBe("2026-12");
    expect(monthParam(monthStart(today, -11))).toBe("2025-12");
  });

  it("reads it back as an offset from this month, across years", () => {
    expect(monthOffset("2026-11", today)).toBe(0);
    expect(monthOffset("2026-12", today)).toBe(1);
    expect(monthOffset("2027-02", today)).toBe(3);
    expect(monthOffset("2025-12", today)).toBe(-11);
  });

  it.each([null, "", "2026-13", "2026-1", "november", "2026-12-04"])("reads %s as this month", (param) => {
    expect(monthOffset(param, today)).toBe(0);
  });
});

describe("weekOf", () => {
  it("is the Monday-first week holding the date, across a month's end, every day one to pick", () => {
    // Saturday 28 November 2026: Monday 23 to Sunday 29.
    expect(weekOf(new Date(2026, 10, 28, 15)).map((d) => d.key)).toEqual([
      "2026-11-23",
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
    ]);
    // Wednesday 2 December 2026 starts in November.
    const week = weekOf(new Date(2026, 11, 2));
    expect(week[0].key).toBe("2026-11-30");
    expect(week.every((d) => d.inMonth)).toBe(true);
  });

  it("starts on the day itself when it is a Monday", () => {
    expect(weekOf(new Date(2026, 10, 23))[0].key).toBe("2026-11-23");
  });
});
