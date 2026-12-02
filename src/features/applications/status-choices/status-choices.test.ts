import { describe, expect, it } from "vitest";
import { OUTCOME_OPTIONS, OUTCOMES } from "@/lib/applications";
import { statusChoices } from "@/features/applications/status-choices/status-choices";

const inProgress = { status: "active" as const, outcome: null, applied_on: "2026-11-02" };
const rejected = { status: "closed" as const, outcome: "rejected" as const, applied_on: "2026-11-02" };

describe("statusChoices", () => {
  it("offers each outcome for an Active application, dated today, and no Reopen", () => {
    const choices = statusChoices(inProgress, "2026-11-25");
    expect(choices.map((c) => c.label)).toEqual(OUTCOMES.map((o) => `Mark ${OUTCOME_OPTIONS[o].label}`));
    expect(choices[0].label).toBe("Mark Offer");
    expect(choices[1].change).toEqual({ status: "closed", outcome: "rejected", closed_on: "2026-11-25" });
    expect(choices.some((c) => c.separated)).toBe(false);
  });

  it("dates an application applied for today, but not one applied for after today", () => {
    expect(statusChoices({ ...inProgress, applied_on: "2026-11-25" }, "2026-11-25")[0].change.closed_on).toBe("2026-11-25");
    expect(statusChoices({ ...inProgress, applied_on: "2026-11-26" }, "2026-11-25")[0].change.closed_on).toBeNull();
  });

  it("leaves out a Closed application's own outcome, keeps its closed date, and offers Reopen after a separator", () => {
    const choices = statusChoices(rejected, "2026-11-25");
    expect(choices.map((c) => c.label)).not.toContain("Mark Rejected");
    expect(choices[0].change).toEqual({ status: "closed", outcome: "offer" });
    expect(choices.at(-1)).toEqual({
      label: "Reopen",
      change: { status: "active", outcome: null, closed_on: null, outcome_note: null },
      separated: true,
    });
  });
});
