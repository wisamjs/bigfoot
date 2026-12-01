import { describe, expect, it } from "vitest";
import { interviewDayMarks } from "@/components/shared/day-marks/day-marks";

// Local times: the tests check the viewer's own day, whatever time zone they run in.
const NOW = new Date(2026, 10, 25, 9, 0); // Wed, Nov 25
const on = (day: number, hour = 14) => ({ interview: { at: new Date(2026, 10, day, hour).toISOString() } });

describe("interviewDayMarks", () => {
  const byDay = new Map([
    ["2026-11-25", [on(25, 8), on(25, 15)]],
    ["2026-11-24", [on(24)]],
    ["2026-11-27", [on(27)]],
  ]);

  it("dots a day in the given colour while any of its interviews is ahead, and grey once all are past", () => {
    const marks = interviewDayMarks(byDay, NOW, "bg-brand");
    expect(marks.get("2026-11-25")?.dot).toBe("bg-brand");
    expect(marks.get("2026-11-27")?.dot).toBe("bg-brand");
    expect(marks.get("2026-11-24")?.dot).toBe("bg-body-subtle");
    expect(interviewDayMarks(byDay, NOW, "bg-tone-blue-fg").get("2026-11-25")?.dot).toBe("bg-tone-blue-fg");
  });

  it("labels each day with how many interviews it holds", () => {
    const marks = interviewDayMarks(byDay, NOW, "bg-brand");
    expect(marks.get("2026-11-25")?.label).toBe("2 interviews");
    expect(marks.get("2026-11-24")?.label).toBe("1 interview");
  });

  it("marks no day without interviews", () => {
    expect(interviewDayMarks(new Map(), NOW, "bg-brand").size).toBe(0);
  });
});
