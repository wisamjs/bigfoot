import { describe, expect, it } from "vitest";
import { application, interview } from "@/test/applications";
import { hasWhatsHelping, passRate, whatsHelping } from "@/lib/whats-helping";
import type { Interview } from "@/lib/applications";

/** One application with one completed interview: passed with an Offer, not passed when Rejected, unknown while Active. */
function one(id: string, result: "passed" | "not passed" | "unknown", fields: Partial<Interview> = {}) {
  const closed = result !== "unknown";
  return application(id, {
    status: closed ? "closed" : "active",
    outcome: closed ? (result === "passed" ? "offer" : "no_offer") : null,
    cause: result === "not passed" ? "rejected" : null,
    interviews: [interview(`${id}-i`, fields)],
  });
}

describe("what's helping", () => {
  it("compares the pass rate with prep notes against without, each from 3 known interviews", () => {
    const apps = [
      one("a", "passed", { prep_notes: "Read the blog." }),
      one("b", "passed", { prep_notes: "Practise the story." }),
      one("c", "not passed", { prep_notes: "Skim the docs." }),
      one("d", "not passed"),
      one("e", "passed", { prep_notes: "   " }),
      one("f", "not passed"),
      // Unknown results count on neither side.
      one("g", "unknown", { prep_notes: "Notes." }),
    ];
    const helping = whatsHelping(apps);
    expect(helping.prepNotes).toEqual({ with: { passed: 2, known: 3 }, without: { passed: 1, known: 3 } });
    expect(hasWhatsHelping(helping)).toBe(true);
    expect(passRate({ passed: 2, known: 3 })).toBeCloseTo(0.667, 3);
  });

  it("reads too few to tell for a side with fewer than 3, and leaves the card out when nothing compares", () => {
    const apps = [one("a", "passed", { prep_notes: "Notes." }), one("b", "passed"), one("c", "not passed"), one("d", "passed")];
    const helping = whatsHelping(apps);
    expect(helping.prepNotes).toEqual({ with: null, without: { passed: 2, known: 3 } });
    expect(helping.takeaways).toEqual([]);
    expect(hasWhatsHelping(helping)).toBe(false);
    expect(hasWhatsHelping(whatsHelping([]))).toBe(false);
  });

  it("compares each category before and after its first takeaway, the takeaway's own interview before", () => {
    const design = (id: string, month: string, result: "passed" | "not passed", takeaway: string | null = null) =>
      one(id, result, { category: "system_design", at: `2026-${month}-10T15:00:00Z`, takeaway });
    const apps = [
      design("e", "05", "passed"),
      design("a", "01", "not passed"),
      design("c", "03", "not passed", "Draw the boxes first."),
      design("b", "02", "passed"),
      design("d", "04", "passed", "Ask about scale."),
      // A blank takeaway, and one on an interview not yet completed, are not the first.
      one("blank", "not passed", { category: "recruiter", at: "2026-01-01T15:00:00Z", takeaway: " " }),
      one("ahead", "unknown", { category: "recruiter", at: "2026-12-01T15:00:00Z", completed: false, takeaway: "Smile." }),
      // Recruiter's first takeaway has only one interview after it: too few.
      one("r1", "passed", { category: "recruiter", at: "2026-02-01T15:00:00Z" }),
      one("r2", "passed", { category: "recruiter", at: "2026-03-01T15:00:00Z", takeaway: "Be brief." }),
      one("r3", "passed", { category: "recruiter", at: "2026-04-01T15:00:00Z" }),
    ];
    const helping = whatsHelping(apps);
    expect(helping.takeaways).toEqual([{ category: "system_design", before: { passed: 1, known: 3 }, after: { passed: 2, known: 2 } }]);
    expect(hasWhatsHelping({ ...helping, prepNotes: { with: null, without: null } })).toBe(true);
  });
});
