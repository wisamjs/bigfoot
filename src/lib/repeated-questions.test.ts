import { describe, expect, it } from "vitest";
import { application, interview } from "@/test/applications";
import { categoryRecord, questionKey, repeatedQuestions } from "@/lib/repeated-questions";
import type { Application, Interview } from "@/lib/applications";

/** A completed interview at `at` that asked `asked`, one question per line. */
function asked(id: string, at: string, asked: string, fields: Partial<Interview> = {}): Interview {
  return interview(id, { at, what_they_asked: asked, ...fields });
}

/** An application at `company` ended in No offer after its last interview, so each of its interviews is passed but the last. */
function ended(id: string, company: string, interviews: Interview[]): Application {
  return application(id, { company, status: "closed", outcome: "no_offer", cause: "rejected", interviews });
}

describe("questionKey", () => {
  it("matches questions that differ only in case, spaces, and punctuation", () => {
    expect(questionKey("  Why are you   leaving your current role? ")).toBe("why are you leaving your current role");
    expect(questionKey("why are you leaving your current role")).toBe("why are you leaving your current role");
    expect(questionKey("What’s your take on code review?")).toBe(questionKey("whats your take  on code review"));
  });

  it("leaves nothing of a line of only punctuation", () => {
    expect(questionKey(" ?! ")).toBe("");
  });
});

describe("repeatedQuestions", () => {
  it("lists questions asked in at least two completed interviews, in their most recent wording", () => {
    const apps = [
      application("maple", {
        company: "Maple",
        interviews: [asked("m1", "2026-10-01T15:00:00Z", "Why are you leaving?\nWhat's your stack?")],
      }),
      application("birch", { company: "Birch", interviews: [asked("b1", "2026-10-08T15:00:00Z", "why are you LEAVING")] }),
    ];
    expect(repeatedQuestions(apps)).toEqual([{ text: "why are you LEAVING", times: 2, companies: 2, categories: ["technical"] }]);
  });

  it("counts a question once per interview, and its companies once each", () => {
    const apps = [
      application("maple", {
        company: "Maple",
        interviews: [
          asked("m1", "2026-10-01T15:00:00Z", "Design a rate limiter\nDesign a rate limiter."),
          asked("m2", "2026-10-02T15:00:00Z", "Design a rate limiter", { category: "system_design" }),
        ],
      }),
      application("maple-2", { company: " maple ", interviews: [asked("m3", "2026-10-03T15:00:00Z", "Design a rate limiter")] }),
      application("birch", { company: "Birch", interviews: [asked("b1", "2026-10-04T15:00:00Z", "Design a rate limiter")] }),
    ];
    expect(repeatedQuestions(apps)).toEqual([
      { text: "Design a rate limiter", times: 4, companies: 2, categories: ["technical", "system_design"] },
    ]);
  });

  it("lists the most often asked first, then the most recently asked", () => {
    const apps = [
      application("a", {
        interviews: [
          asked("a1", "2026-10-01T15:00:00Z", "Old pair\nThree times"),
          asked("a2", "2026-10-02T15:00:00Z", "Old pair\nThree times\nNew pair"),
          asked("a3", "2026-10-03T15:00:00Z", "Three times\nNew pair\nOnce"),
        ],
      }),
    ];
    expect(repeatedQuestions(apps).map(({ text, times }) => [text, times])).toEqual([
      ["Three times", 3],
      ["New pair", 2],
      ["Old pair", 2],
    ]);
  });

  it("leaves out upcoming, Unscheduled, and Cancelled interviews, and blank or punctuation-only lines", () => {
    const apps = [
      application("a", {
        interviews: [
          asked("done", "2026-10-01T15:00:00Z", "Why us?\n?\n\n"),
          asked("ahead", "2026-11-20T15:00:00Z", "Why us?", { completed: false }),
          asked("undated", "", "Why us?", { at: null, completed: false }),
          asked("called-off", "2026-10-05T15:00:00Z", "Why us?", { completed: false, cancelled: true }),
        ],
      }),
      application("b", { interviews: [asked("b1", "2026-10-02T15:00:00Z", "?")] }),
    ];
    expect(repeatedQuestions(apps)).toEqual([]);
  });

  it("with a category, counts only that category's interviews", () => {
    const apps = [
      application("a", {
        interviews: [
          asked("a1", "2026-10-01T15:00:00Z", "Why us?", { category: "recruiter" }),
          asked("a2", "2026-10-02T15:00:00Z", "Why us?\nDesign a feed", { category: "system_design" }),
          asked("a3", "2026-10-03T15:00:00Z", "Design a feed", { category: "system_design" }),
        ],
      }),
    ];
    expect(repeatedQuestions(apps, "system_design")).toEqual([
      { text: "Design a feed", times: 2, companies: 1, categories: ["system_design"] },
    ]);
    expect(repeatedQuestions(apps, "recruiter")).toEqual([]);
  });
});

describe("categoryRecord", () => {
  const design = (id: string, at: string, what: string | null = null) =>
    interview(id, { at, category: "system_design", what_they_asked: what });
  // Three System design rounds known: passed at Maple (a later round followed), not passed at Birch and Cedar.
  const history = [
    ended("maple", "Maple", [design("m1", "2026-09-01T15:00:00Z", "Design a feed"), interview("m2", { at: "2026-09-08T15:00:00Z" })]),
    ended("birch", "Birch", [design("b1", "2026-09-10T15:00:00Z", "Design a feed\nShard this")]),
    ended("cedar", "Cedar", [design("c1", "2026-09-12T15:00:00Z", "Shard this.\nDesign a cache")]),
  ];
  const next = { ...design("next", "2026-11-20T15:00:00Z"), completed: false };
  const upcoming = application("oak", { company: "Oak", interviews: [next] });

  it("gives an upcoming interview its category's pass rate and its most asked questions", () => {
    expect(categoryRecord([...history, upcoming], upcoming, next)).toEqual({
      category: "system_design",
      passRate: { category: "system_design", passed: 1, known: 3 },
      questions: [
        { text: "Shard this.", times: 2, companies: 2, categories: ["system_design"] },
        { text: "Design a feed", times: 2, companies: 2, categories: ["system_design"] },
      ],
    });
  });

  it("shows at most three questions", () => {
    const many = ["Q1", "Q2", "Q3", "Q4"].join("\n");
    const apps = [
      application("a", { interviews: [design("a1", "2026-10-01T15:00:00Z", many), design("a2", "2026-10-02T15:00:00Z", many)] }),
    ];
    expect(categoryRecord([...apps, upcoming], upcoming, next)?.questions).toHaveLength(3);
  });

  it("works for an Unscheduled interview", () => {
    const undated = design("undated", "");
    const app = application("oak", { interviews: [{ ...undated, at: null, completed: false }] });
    expect(categoryRecord([...history, app], app, app.interviews[0])?.passRate).toEqual({ category: "system_design", passed: 1, known: 3 });
  });

  it("shows the questions alone when there are too few known interviews to tell", () => {
    const record = categoryRecord([...history.slice(1), upcoming], upcoming, next);
    expect(record?.passRate).toBeNull();
    expect(record?.questions.map(({ text }) => text)).toEqual(["Shard this."]);
  });

  it("shows the pass rate alone when no question repeats", () => {
    const quiet = history.map((app) => ({ ...app, interviews: app.interviews.map((i) => ({ ...i, what_they_asked: null })) }));
    expect(categoryRecord([...quiet, upcoming], upcoming, next)).toEqual({
      category: "system_design",
      passRate: { category: "system_design", passed: 1, known: 3 },
      questions: [],
    });
  });

  it("is left out with too few known interviews and no repeated question", () => {
    expect(categoryRecord([history[0], upcoming], upcoming, next)).toBeNull();
  });

  it("is left out on a completed interview and on a Closed application's", () => {
    const done = history[1];
    expect(categoryRecord([...history, upcoming], done, done.interviews[0])).toBeNull();
    const closed = { ...upcoming, status: "closed" as const, outcome: "no_offer" as const };
    expect(categoryRecord([...history, closed], closed, next)).toBeNull();
  });
});
