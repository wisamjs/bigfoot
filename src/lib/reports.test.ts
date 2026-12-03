import { describe, expect, it } from "vitest";
import { NOW } from "@/test/clock";
import { application, interview } from "@/test/applications";
import { busiestWeek, getReports, heardBack, middleDays, parseReportPeriod, plural, takeawaySource } from "@/lib/reports";
import type { Application } from "@/lib/applications";

// Today is Tuesday 10 November 2026 (src/test/clock.ts). The last 30 days run from 12 October, the 30
// before them from 12 September, and this week from Monday 9 November.

function talk(id: string, at: string, fields: Parameters<typeof interview>[1] = {}) {
  return interview(id, { at, created_at: at, completed: true, ...fields });
}

const maple = application("maple", {
  company: "Maple",
  applied_on: "2026-11-02",
  interviews: [talk("m1", "2026-11-06T15:00:00Z", { category: "recruiter", takeaway: "Lead with the decision." })],
});
const birch = application("birch", {
  company: "Birch",
  applied_on: "2026-10-20",
  status: "closed",
  outcome: "offer",
  closed_on: "2026-11-09",
  interviews: [
    talk("b1", "2026-10-24T15:00:00Z", { category: "recruiter" }),
    talk("b2", "2026-10-30T15:00:00Z", { category: "hiring_manager", takeaway: "  lead with the decision. " }),
  ],
});
const cedar = application("cedar", { company: "Cedar", applied_on: "2026-11-09" });
const aspen = application("aspen", {
  company: "Aspen",
  applied_on: "2026-10-30",
  status: "closed",
  outcome: "no_offer",
  cause: "rejected",
  closed_on: "2026-11-05",
});
const larch = application("larch", {
  company: "Larch",
  applied_on: "2026-10-25",
  status: "closed",
  outcome: "no_offer",
  cause: "withdrawn",
  closed_on: "2026-10-26",
});
// Before the last 30 days, in the 30 before them.
const elm = application("elm", {
  company: "Elm",
  applied_on: "2026-09-20",
  interviews: [talk("e1", "2026-09-28T15:00:00Z", { category: "technical" })],
});

const apps: Application[] = [maple, birch, cedar, aspen, larch, elm];

describe("reports", () => {
  it("reads the period from the URL, 90 days for anything else", () => {
    expect(parseReportPeriod("30d")).toBe("30d");
    expect(parseReportPeriod("all")).toBe("all");
    expect(parseReportPeriod(null)).toBe("90d");
    expect(parseReportPeriod("1y")).toBe("90d");
  });

  it("counts heard back as an interview, or Closed with a cause that is the company's answer", () => {
    expect([maple, birch, cedar, aspen, larch].map(heardBack)).toEqual([true, true, false, true, false]);
  });

  it.each([
    ["rejected", true],
    ["position_filled", true],
    ["no_open_position", true],
    ["not_the_right_fit", true],
    ["no_response", false],
    ["withdrawn", false],
  ] as const)("counts a Closed application with no interviews and the cause %s as heard back: %s", (cause, heard) => {
    expect(heardBack({ ...aspen, cause })).toBe(heard);
  });

  it("doesn't count a Closed application with no cause and no interviews as heard back", () => {
    expect(heardBack({ ...aspen, cause: null })).toBe(false);
    expect(heardBack({ ...aspen, outcome: "offer", cause: null })).toBe(false);
  });

  it("counts any Closed application with an interview as heard back, whatever its cause", () => {
    expect(heardBack({ ...birch, status: "closed", outcome: "no_offer", cause: "no_response" })).toBe(true);
  });

  it("totals the last 30 days against the 30 before them", () => {
    const { totals } = getReports(apps, "30d", NOW);
    expect(totals).toEqual({
      sent: 5,
      change: 4,
      heardBack: 3,
      interviews: 3,
      interviewedApplications: 2,
      offers: [{ company: "Birch", rounds: 2 }],
    });
  });

  it("leaves the change out for All time", () => {
    const { totals } = getReports(apps, "all", NOW);
    expect(totals.sent).toBe(6);
    expect(totals.change).toBeNull();
  });

  it("counts applications sent in each week, Monday first, ending with this week", () => {
    const thirty = getReports(apps, "30d", NOW).weeks;
    expect(thirty).toHaveLength(5);
    expect(thirty.map((w) => w.count)).toEqual([0, 2, 1, 1, 1]);
    expect(thirty.at(-1)).toMatchObject({ label: "Now", current: true });
    expect(thirty[0].start).toEqual(new Date(2026, 9, 12));
    expect(getReports(apps, "90d", NOW).weeks).toHaveLength(12);
    // All time: from the week of the first application, 14 September, to this week.
    expect(getReports(apps, "all", NOW).weeks).toHaveLength(9);
    expect(getReports([], "all", NOW).weeks).toHaveLength(1);
  });

  it("names the busiest week, the latest of a tie, and none when every week is empty", () => {
    const weeks = getReports(apps, "30d", NOW).weeks;
    expect(busiestWeek(weeks)?.start).toEqual(new Date(2026, 9, 19));
    expect(busiestWeek(getReports([], "30d", NOW).weeks)).toBeNull();
  });

  it("follows the period's applications from applying to Offer", () => {
    expect(getReports(apps, "30d", NOW).funnel).toEqual([
      { label: "Applied", value: 5 },
      { label: "Heard back", value: 3 },
      { label: "Interviewed", value: 2 },
      { label: "Offer", value: 1 },
    ]);
  });

  it("counts days to a first reply, the first interview added or a closed date, shortest first", () => {
    const reports = getReports(apps, "30d", NOW);
    expect(reports.replies).toEqual([
      { company: "Birch", days: 4 },
      { company: "Maple", days: 4 },
      { company: "Aspen", days: 6 },
    ]);
    expect(middleDays(reports.replies)).toBe(4);
    expect(middleDays([])).toBeNull();
    // Active with no answer: Cedar. Larch was withdrawn, so isn't waiting on one.
    expect(reports.waitingOnReply).toEqual([{ company: "Cedar", days: 1 }]);
  });

  it("counts the period's completed interviews by category, most first", () => {
    expect(getReports(apps, "30d", NOW).categories).toEqual([
      { category: "recruiter", count: 2 },
      { category: "hiring_manager", count: 1 },
    ]);
  });

  it("says where every application of the period stands, in order of progress, Applied apart from Waiting, a Closed one by outcome", () => {
    expect(getReports(apps, "30d", NOW).standings.map(({ label, count }) => [label, count])).toEqual([
      ["Waiting", 1],
      ["Applied", 1],
      ["Offer", 1],
      ["Closed · Rejected", 1],
      ["Closed · Withdrawn", 1],
    ]);
  });

  it("lists takeaways written more than once, matched without case or spaces, naming the latest", () => {
    const [takeaway, ...rest] = getReports(apps, "30d", NOW).takeaways;
    expect(rest).toEqual([]);
    expect(takeaway).toEqual({ text: "Lead with the decision.", times: 2, category: "recruiter", company: "Maple" });
    expect(takeawaySource(takeaway)).toBe("Recruiter, Maple");
  });

  it("shows zeroes for a period with nothing in it", () => {
    const reports = getReports(apps, "30d", new Date(2027, 5, 1));
    expect(reports.totals).toMatchObject({ sent: 0, change: 0, heardBack: 0, interviews: 0, offers: [] });
    expect(reports.funnel.map((bar) => bar.value)).toEqual([0, 0, 0, 0]);
    expect(reports.standings).toEqual([]);
  });

  it("counts an Offer only in the period its application was sent, in the totals and the funnel alike", () => {
    // Sent before the last 30 days, its Offer came inside them: in neither count for 30 days.
    const oak = application("oak", {
      company: "Oak",
      applied_on: "2026-09-01",
      status: "closed",
      outcome: "offer",
      closed_on: "2026-11-02",
    });
    const offers = (period: "30d" | "90d") => {
      const reports = getReports([...apps, oak], period, NOW);
      return [reports.totals.offers.map((offer) => offer.company), reports.funnel.at(-1)!.value];
    };
    expect(offers("30d")).toEqual([["Birch"], 1]);
    expect(offers("90d")).toEqual([["Birch", "Oak"], 2]);
  });

  it("names one or many", () => {
    expect(plural(1, "day", "days")).toBe("1 day");
    expect(plural(0, "day", "days")).toBe("0 days");
  });

  it("orders ties by company: replies, and applications still waiting", () => {
    const waiting = ["Oak", "Ash"].map((company) => application(company.toLowerCase(), { company, applied_on: "2026-11-02" }));
    const replied = ["Pine", "Fir"].map((company) =>
      application(company.toLowerCase(), {
        company,
        applied_on: "2026-11-02",
        interviews: [talk(`${company}-i`, "2026-11-04T15:00:00Z")],
      }),
    );
    const reports = getReports([...waiting, ...replied], "30d", NOW);
    expect(reports.waitingOnReply.map((reply) => reply.company)).toEqual(["Ash", "Oak"]);
    expect(reports.replies.map((reply) => reply.company)).toEqual(["Fir", "Pine"]);
  });

  it("shows at most three repeated takeaways, a tie in count by the latest", () => {
    const said = (id: string, at: string, takeaway: string) => talk(id, at, { takeaway });
    const app = application("many", {
      company: "Many",
      applied_on: "2026-10-20",
      interviews: [
        said("a1", "2026-10-21T15:00:00Z", "Ask about the team."),
        said("a2", "2026-10-22T15:00:00Z", "Ask about the team."),
        said("b1", "2026-10-23T15:00:00Z", "Slow down."),
        said("b2", "2026-10-29T15:00:00Z", "Slow down."),
        said("c1", "2026-10-24T15:00:00Z", "Bring numbers."),
        said("c2", "2026-10-25T15:00:00Z", "Bring numbers."),
        said("c3", "2026-10-26T15:00:00Z", "Bring numbers."),
        said("d1", "2026-10-27T15:00:00Z", "Pause first."),
        said("d2", "2026-10-28T15:00:00Z", "Pause first."),
        said("e1", "2026-10-28T16:00:00Z", "   "),
      ],
    });
    expect(getReports([app], "30d", NOW).takeaways.map((t) => t.text)).toEqual(["Bring numbers.", "Slow down.", "Pause first."]);
  });

  it("copes with missing dates and outcomes", () => {
    const offer = application("offer", {
      company: "Offer Co",
      applied_on: "2026-11-02",
      status: "closed",
      outcome: "offer",
      closed_on: null,
    });
    const ended = application("ended", { company: "Ended Co", applied_on: "2026-11-02", status: "closed", outcome: null, closed_on: null });
    const noTime = application("noTime", {
      company: "No Time Co",
      applied_on: "2026-11-02",
      interviews: [interview("u1", { created_at: "" })],
    });
    const reports = getReports([offer, ended, noTime], "30d", NOW);
    expect(reports.totals.offers).toEqual([{ company: "Offer Co", rounds: 0 }]);
    expect(reports.standings.map((row) => row.id)).toContain("closed-none");
    expect(reports.replies).toEqual([]);
  });
});
