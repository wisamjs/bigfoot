import { describe, expect, it } from "vitest";
import { NOW } from "@/test/clock";
import { application, interview } from "@/test/applications";
import {
  boardGroup,
  gapSentence,
  levelGroup,
  salaryAmount,
  salaryGroup,
  whichRolesReply,
  type Gap,
  type Grouping,
} from "@/lib/which-roles-reply";
import type { Application } from "@/lib/applications";

/** `count` applications sent long enough ago to count, the first `heard` of them heard back. */
function apps(prefix: string, count: number, heard: number, fields: Partial<Application> = {}): Application[] {
  return Array.from({ length: count }, (_, i) =>
    application(`${prefix}-${i}`, {
      applied_on: "2026-09-01",
      interviews: i < heard ? [interview(`${prefix}-${i}-i`)] : [],
      ...fields,
    }),
  );
}

describe("which roles reply", () => {
  it("reads the level from the title, the first of the list found, whole words, any case", () => {
    expect(levelGroup("Senior Staff Engineer")).toBe("Staff");
    expect(levelGroup("Engineering Manager")).toBe("Manager");
    expect(levelGroup("Team lead, Payments")).toBe("Lead");
    expect(levelGroup("head of Platform")).toBe("Head");
    expect(levelGroup("PRINCIPAL engineer")).toBe("Principal");
    expect(levelGroup("Leadership coach")).toBe("No level");
    expect(levelGroup("Engineer")).toBe("No level");
  });

  it("reads a salary's first amount from free text, best effort", () => {
    expect(salaryAmount("$160,000")).toBe(160_000);
    expect(salaryAmount("160k")).toBe(160_000);
    expect(salaryAmount("$150k–$180k")).toBe(150_000);
    expect(salaryAmount("CAD $162.5K + equity")).toBe(162_500);
    expect(salaryAmount("$175000 base")).toBe(175_000);
    expect(salaryAmount("Competitive")).toBeNull();
    expect(salaryAmount("160")).toBeNull();
    expect(salaryAmount("$80/hour")).toBeNull();
    expect(salaryAmount(null)).toBeNull();
  });

  it("bands a salary by $20k, else Not listed", () => {
    expect(salaryGroup("$160,000")).toBe("$160k–180k");
    expect(salaryGroup("179k")).toBe("$160k–180k");
    expect(salaryGroup("$150k–$180k")).toBe("$140k–160k");
    expect(salaryGroup("DOE")).toBe("Not listed");
  });

  it("reads the job board from the posting link", () => {
    expect(boardGroup("https://jobs.ashbyhq.com/maple/1")).toBe("Ashby");
    expect(boardGroup("https://boards.greenhouse.io/maple/jobs/1")).toBe("Greenhouse");
    expect(boardGroup("https://job-boards.greenhouse.io/maple/jobs/1")).toBe("Greenhouse");
    expect(boardGroup("https://notashbyhq.com/1")).toBe("Other");
    expect(boardGroup("https://maple.example/careers")).toBe("Other");
    expect(boardGroup("not a link")).toBe("Other");
    expect(boardGroup(null)).toBe("Other");
  });

  it("groups applications not too new to count, 5 or more to a group, highest rate first, and finds the gap", () => {
    const all = [
      ...apps("senior", 10, 6, { title: "Senior Engineer" }),
      ...apps("staff", 5, 1, { title: "Staff Engineer" }),
      // Too few to show.
      ...apps("principal", 4, 0, { title: "Principal Engineer" }),
      // Too new to count: Active, not heard back, sent inside the usual 14 days.
      application("fresh", { title: "Staff Engineer", applied_on: "2026-11-05" }),
    ];
    const { groupings, gaps } = whichRolesReply(all, NOW);
    expect(groupings.map(({ grouping, groups }) => [grouping, groups.map((g) => `${g.name} ${g.heardBack}/${g.count}`)])).toEqual([
      ["source", ["Applied to the posting 7/19"]],
      ["level", ["Senior 6/10", "Staff 1/5"]],
      ["location", ["Not set 7/19"]],
      ["salary", ["Not listed 7/19"]],
      ["board", ["Other 7/19"]],
    ]);
    expect(gaps).toHaveLength(1);
    expect(gapSentence(gaps[0])).toBe("Staff roles reply a third as often as Senior");
  });

  it("counts a gap from 1.5 times, at most two, largest first", () => {
    const all = [
      // Location: Hybrid 3 of 5 against Remote 2 of 5, exactly 1.5 times.
      ...apps("hybrid", 5, 3, { location: "hybrid", title: "Senior Engineer", salary: "$150k" }),
      ...apps("remote", 5, 2, { location: "remote", title: "Senior Engineer", salary: "$150k" }),
      // Level: Senior 5 of 10 against Staff 0 of 5; salary: $150k 5 of 10 against Not listed 0 of 5. Hybrid
      // falls to 3 of 10, closer to Remote's 2 of 5 than 1.5 times.
      ...apps("staff", 5, 0, { location: "hybrid", title: "Staff Engineer" }),
    ];
    const { gaps } = whichRolesReply(all, NOW);
    expect(gaps.map((gap) => gap.grouping)).toEqual(["level", "salary"]);
    expect(gaps.map(gapSentence)).toEqual([
      "Staff roles reply far less often than Senior",
      "Roles with no salary listed reply far less often than $140k–160k",
    ]);
    const location = whichRolesReply(all.slice(0, 10), NOW).gaps;
    expect(location.map(gapSentence)).toEqual(["Remote roles reply two thirds as often as Hybrid"]);
  });

  it("has no gap when every group's rate is close, or none heard back", () => {
    expect(whichRolesReply([...apps("a", 5, 0, { title: "Senior" }), ...apps("b", 5, 0, { title: "Staff" })], NOW).gaps).toEqual([]);
    expect(whichRolesReply([...apps("a", 5, 4, { title: "Senior" }), ...apps("b", 5, 3, { title: "Staff" })], NOW).gaps).toEqual([]);
    expect(whichRolesReply([], NOW)).toEqual({ groupings: [], gaps: [] });
  });

  it("groups by source, and finds how much more often referrals reply", () => {
    const all = [
      ...apps("posted", 10, 2),
      ...apps("referred", 5, 4, { source: "referral" }),
      ...apps("cold", 4, 4, { source: "cold_contact" }),
    ];
    const { groupings, gaps } = whichRolesReply(all, NOW);
    expect(groupings[0]).toEqual({
      grouping: "source",
      groups: [
        { name: "Referral", heardBack: 4, count: 5 },
        { name: "Applied to the posting", heardBack: 2, count: 10 },
      ],
    });
    expect(gaps.map(gapSentence)).toEqual(["Applications to the posting reply a quarter as often as referrals"]);
  });

  it("names each kind of group in its sentence", () => {
    const sentence = (grouping: Grouping, best: string, worst: string, share = 0.5) =>
      gapSentence({
        grouping,
        best: { name: best, heardBack: 10, count: 10 },
        worst: { name: worst, heardBack: Math.round(share * 10), count: 10 },
      } satisfies Gap);
    expect(sentence("level", "No level", "Staff")).toBe("Staff roles reply half as often as those with no level");
    expect(sentence("level", "Senior", "No level", 0.3)).toBe("Roles with no level reply a third as often as Senior");
    expect(sentence("location", "Not set", "Remote", 0.2)).toBe("Remote roles reply a quarter as often as those with no location");
    expect(sentence("location", "Hybrid", "Not set")).toBe("Roles with no location reply half as often as Hybrid");
    expect(sentence("salary", "Not listed", "$160k–180k")).toBe(
      "Roles paying $160k–180k reply half as often as those with no salary listed",
    );
    expect(sentence("board", "Other", "Ashby")).toBe("Roles on Ashby reply half as often as other job boards");
    expect(sentence("board", "Greenhouse", "Other")).toBe("Roles on other job boards reply half as often as Greenhouse");
    expect(sentence("source", "Referral", "Applied to the posting", 0.3)).toBe(
      "Applications to the posting reply a third as often as referrals",
    );
    expect(sentence("source", "Applied to the posting", "A recruiter reached out")).toBe(
      "Roles a recruiter brought reply half as often as applications to the posting",
    );
    expect(sentence("source", "A recruiter reached out", "Cold contact")).toBe(
      "Cold contacts reply half as often as roles a recruiter brought",
    );
    expect(sentence("source", "Cold contact", "Other")).toBe("Applications made another way reply half as often as cold contacts");
    expect(sentence("source", "Other", "Referral")).toBe("Referrals reply half as often as those made another way");
  });
});
