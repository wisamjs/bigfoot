import { describe, expect, it } from "vitest";
import { causeGroupsFor, closeChanges, startingEnding, withOutcome } from "@/features/applications/close-changes/close-changes";

const active = { status: "active" as const, applied_on: "2026-11-01", outcome: null, cause: null, outcome_note: null };
const closed = {
  status: "closed" as const,
  applied_on: "2026-11-01",
  outcome: "no_offer" as const,
  cause: "rejected" as const,
  outcome_note: "Not now.",
};

describe("startingEnding", () => {
  it("starts an Active application on No offer, no cause, and no note", () => {
    expect(startingEnding(active)).toEqual({ outcome: "no_offer", cause: null, note: "" });
  });

  it("starts a Closed application on its ending as saved", () => {
    expect(startingEnding(closed)).toEqual({ outcome: "no_offer", cause: "rejected", note: "Not now." });
  });
});

describe("withOutcome", () => {
  it("clears a cause that goes with the other outcome", () => {
    expect(withOutcome({ outcome: "no_offer", cause: "rejected", note: "" }, "offer")).toEqual({ outcome: "offer", cause: null, note: "" });
    expect(withOutcome({ outcome: "offer", cause: "declined_offer", note: "" }, "no_offer").cause).toBeNull();
  });

  it("keeps a cause that still fits", () => {
    expect(withOutcome({ outcome: "offer", cause: "accepted", note: "x" }, "offer")).toEqual({
      outcome: "offer",
      cause: "accepted",
      note: "x",
    });
  });
});

describe("causeGroupsFor", () => {
  it("offers only You ended it's Accepted and Declined offer with an Offer", () => {
    expect(causeGroupsFor("offer")).toEqual([{ label: "You ended it", causes: ["accepted", "declined_offer"] }]);
  });

  it("offers every other cause, in its three groups, with No offer", () => {
    expect(causeGroupsFor("no_offer")).toEqual([
      { label: "They ended it", causes: ["rejected", "position_filled", "no_open_position", "no_response"] },
      { label: "You ended it", causes: ["withdrawn"] },
      { label: "Mutual", causes: ["not_the_right_fit"] },
    ]);
  });
});

describe("closeChanges", () => {
  const defaults = startingEnding(active);

  it("closes with the defaults as No offer, no cause, and today's closed date, with the answers", () => {
    const answers = [{ id: "i1", cancelled: true as const }];
    expect(closeChanges(active, defaults, answers, "2026-11-28")).toEqual({
      status: "closed",
      outcome: "no_offer",
      cause: null,
      outcome_note: null,
      closed_on: "2026-11-28",
      interviews: answers,
    });
  });

  it("gives no closed date to an application applied for after today", () => {
    expect(closeChanges({ ...active, applied_on: "2026-11-29" }, defaults, [], "2026-11-28").closed_on).toBeNull();
  });

  it("changes only the ending of a Closed application, keeping its closed date", () => {
    expect(closeChanges(closed, { outcome: "offer", cause: "declined_offer", note: "  Too far.  " }, [], "2026-11-28")).toEqual({
      outcome: "offer",
      cause: "declined_offer",
      outcome_note: "Too far.",
    });
  });
});
