import type { StoryObj } from "@storybook/nextjs-vite";
import type { AccessToken, ShareLink } from "@/lib/api";
import { isClosed, type Application, type Interview } from "@/lib/applications";
import type { CurrentUser } from "@/lib/current-user";
import type { Journey } from "@/lib/journey";
import { previewApplications } from "@/lib/mock-data";
import { application, interview, posting } from "@/test/applications";

// The Pages stories' data: one job seeker's search, seen at one fixed today (Wednesday 18 November
// 2026, 9:30 in the viewer's time zone; `parameters.now` in .storybook/preview.tsx), so relative
// dates and the calendar's month never drift.

const YEAR = 2026;
const MONTH = 10; // November
const DAY = 18;

/** Today, 9:30 local time. */
export const NOW = new Date(YEAR, MONTH, DAY, 9, 30);

/** `days` from today at `hour`:`minute` local time, as an ISO timestamp; negative is past. */
export function on(days: number, hour: number, minute = 0) {
  return new Date(YEAR, MONTH, DAY + days, hour, minute).toISOString();
}

/** `days` from today as a local YYYY-MM-DD date. */
export function dayOf(days: number) {
  const date = new Date(YEAR, MONTH, DAY + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * Full-page stories at the fixed today, without the docs page. A page has its landmarks and one
 * <h1>, so axe checks those too, as npm run a11y does on the running app.
 */
export const PAGE = {
  parameters: {
    layout: "fullscreen",
    a11y: {
      config: {
        rules: ["region", "landmark-one-main", "page-has-heading-one"].map((id) => ({ id, enabled: true })),
      },
    },
  },
  tags: ["!autodocs"],
};

/** A story at a laptop's width, 1280px. */
export const DESKTOP = { globals: { viewport: { value: "desktop", isRotated: false } } } satisfies StoryObj;
/** A story at a phone's width, 414px. */
export const MOBILE = { globals: { viewport: { value: "mobile2", isRotated: false } } } satisfies StoryObj;
/** A story at the narrowest phone's width, 320px. */
export const NARROW = { globals: { viewport: { value: "mobile1", isRotated: false } } } satisfies StoryObj;

export const user: CurrentUser = {
  id: "u1",
  name: "Alex Morgan",
  firstName: "Alex",
  email: "alex.morgan@example.com",
  image: null,
};

/** An interview of `app` `days` from today; completed when that is before 9:30 today. */
function round(app: string, id: string, fields: Partial<Interview> & Pick<Interview, "category" | "title">, days: number, hour: number) {
  const at = on(days, hour);
  // Booked three days ahead, so Reports counts its first reply from then.
  return interview(`${app}-${id}`, {
    application_id: app,
    at,
    completed: Date.parse(at) < NOW.getTime(),
    created_at: on(days - 3, 9),
    ...fields,
  });
}

/** An Active application; Waiting when nothing is ahead. */
function active(id: string, fields: Partial<Application> & Pick<Application, "company" | "title">): Application {
  const interviews = fields.interviews ?? [];
  const waiting = interviews.every((i) => i.completed);
  return application(id, {
    applied_on: dayOf(-30),
    is_waiting: waiting,
    waiting_since: waiting ? (interviews.at(-1)?.at ?? fields.applied_on ?? dayOf(-30)) : null,
    ...fields,
    interviews,
  });
}

/** A Closed application with `outcome`, ended `daysAgo`; `fields` can give its cause. */
function done(
  id: string,
  outcome: NonNullable<Application["outcome"]>,
  daysAgo: number,
  fields: Partial<Application> & Pick<Application, "company" | "title">,
) {
  return application(id, {
    applied_on: dayOf(-40),
    status: "closed",
    outcome,
    closed_on: dayOf(-daysAgo),
    is_waiting: false,
    waiting_since: null,
    ...fields,
  });
}

/** Rounds ahead, rounds behind, prep notes, interview notes and a takeaway: the application page's fullest. */
export const lumen = active("lumen", {
  company: "Lumen Bio",
  title: "Engineering Manager, ML Platform",
  location: "hybrid",
  office_days: 3,
  salary: "$210k–$240k",
  posting_url: "https://lumenbio.example/careers/em-ml-platform",
  applied_on: dayOf(-26),
  interviews: [
    round(
      "lumen",
      "screen",
      {
        category: "recruiter",
        title: "Recruiter Screen",
        how_it_went:
          "Quick walkthrough of my last team and how I ran quarterly planning. Two squads, 11 engineers, reporting to the Director of Platform. Band lines up with what I asked for.\n\nNext: hiring manager.",
      },
      -17,
      10,
    ),
    round(
      "lumen",
      "manager",
      {
        category: "hiring_manager",
        title: "Hiring Manager",
        what_they_asked:
          "Tell me about a time you had to let someone go.\nHow do you decide what your team does not build?\nWhat does a good first 90 days look like here?",
        how_it_went:
          "Dug into how I handle underperformance and how I split time between hands-on work and people work. The incident story landed well.\n\nRambled on the roadmap question. Next time: lead with the decision, then the trade-off.",
        takeaway: "Lead with the decision, then the trade-off, then what I would measure.",
      },
      -10,
      11,
    ),
    round(
      "lumen",
      "deep-dive",
      {
        category: "project_deep_dive",
        title: "Technical Deep-Dive",
        prep_notes:
          "Pick the feature-store migration.\nDraw the before and after first.\nHave numbers ready: latency, cost, on-call pages.",
      },
      2,
      11,
    ),
    round("lumen", "leadership", { category: "people_management", title: "Leadership" }, 9, 13),
  ],
});

/** An interview this afternoon: Home's Next up. */
export const tilth = active("tilth", {
  company: "Tilth Agritech",
  title: "Head of Engineering",
  location: "remote",
  applied_on: dayOf(-12),
  interviews: [round("tilth", "manager", { category: "hiring_manager", title: "Hiring Manager" }, 0, 14)],
});

/** A Round behind with no notes, and one ahead with nothing written yet. */
export const northwind = active("northwind", {
  company: "Northwind Labs",
  title: "Engineering Manager, Data Products",
  location: "in_office",
  applied_on: dayOf(-20),
  interviews: [
    round("northwind", "screen", { category: "recruiter", title: "Recruiter Screen" }, -12, 10),
    round("northwind", "onsite", { category: "decision_maker", title: "Onsite Loop" }, 11, 9),
  ],
});

/** Waiting to hear back since its one interview. */
export const fernway = active("fernway", {
  company: "Fernway Health",
  title: "Engineering Manager, Platform",
  applied_on: dayOf(-21),
  interviews: [
    round(
      "fernway",
      "screen",
      {
        category: "recruiter",
        title: "Recruiter Screen",
        how_it_went: "Friendly. They are hiring two managers this quarter.",
      },
      -13,
      15,
    ),
  ],
});

/** Applied this week, no interview yet. */
export const quillon = active("quillon", {
  company: "Quillon Learning",
  title: "Senior Engineering Manager",
  location: "remote",
  salary: "$190k",
  posting_url: "https://quillon.example/jobs/1",
  applied_on: dayOf(-5),
});

/** Applied over a month ago with no reply: Ghosted, past the job seeker's usual wait. */
export const kestrel = active("kestrel", {
  company: "Kestrel Freight",
  title: "Engineering Manager, Logistics",
  location: "remote",
  applied_on: dayOf(-34),
});

/** An Offer to decide, from yesterday. */
export const cobalt = done("cobalt", "offer", 1, {
  company: "Cobalt Genomics",
  title: "Engineering Manager, Web",
  salary: "$225k",
  outcome_note: "Offer letter by Friday. Start date flexible.",
  interviews: [
    round("cobalt", "screen", { category: "recruiter", title: "Recruiter" }, -20, 10),
    round("cobalt", "manager", { category: "hiring_manager", title: "Hiring Manager" }, -15, 13),
    round("cobalt", "design", { category: "system_design", title: "System Design" }, -10, 11),
    round(
      "cobalt",
      "leadership",
      {
        category: "people_management",
        title: "Leadership",
        how_it_went: "Long talk about growing leads. They want someone to build the managers’ bench.",
        takeaway: "Bring one story about growing a lead into a manager.",
      },
      -6,
      14,
    ),
  ],
});

/** Rejected, with an outcome note; its Deep-Dive takeaway shows before Lumen Bio's. */
export const brightwater = done("brightwater", "no_offer", 3, {
  cause: "rejected",
  company: "Brightwater Data",
  title: "Director of Engineering",
  outcome_note: "They went with an internal candidate.",
  interviews: [
    round("brightwater", "screen", { category: "recruiter", title: "Recruiter Screen" }, -32, 10),
    round(
      "brightwater",
      "deep-dive",
      {
        category: "project_deep_dive",
        title: "Technical Deep-Dive",
        what_they_asked: "Walk us through the riskiest migration you led.\nWhat would you do differently?",
        how_it_went: "Talked too long before drawing anything. They lost the thread halfway.",
        takeaway: "Draw the system before talking through it.",
      },
      -24,
      14,
    ),
  ],
});

/** Withdrawn after the first call. */
export const plinth = done("plinth", "no_offer", 8, {
  cause: "withdrawn",
  company: "Plinth Systems",
  title: "Engineering Manager",
  interviews: [round("plinth", "screen", { category: "recruiter", title: "Recruiter Screen" }, -14, 12)],
});

/** Everything at once: Waiting, Interviewing, an Offer, and Closed ones. */
export const applications = [lumen, tilth, northwind, fernway, quillon, cobalt, brightwater, plinth];

/** The job search with a Ghosted application beside the Applied one. */
export const ghostedApplications = [...applications, kestrel];

/** Northwind's onsite moved three weeks out, so the calendar isn't running dry: Home's nudge is Fernway, Gone quiet. */
export const bookedApplications = applications.map((app) =>
  app.id === "northwind" ? { ...app, interviews: app.interviews.map((i, n) => (n === 1 ? { ...i, at: on(21, 9) } : i)) } : app,
);

/** Booked, without Fernway: nothing is past the usual wait, so Home's nudge is the weekly target. */
export const calmApplications = bookedApplications.filter((app) => app.id !== "fernway");

/** Only one heard back, so the usual wait is the 14-day fallback: Quillon is Applied, Kestrel Ghosted. */
export const fewHeardBack = [fernway, quillon, kestrel];

/** Postings, newest first: one with its posting link and location, one without either. */
export const postings = [
  posting("alder", {
    company: "Alder & Finch",
    title: "Platform Engineer",
    location: "remote",
    posting_url: "https://jobs.example.com/alder-finch/platform-engineer",
    created_at: on(-1, 12),
  }),
  posting("kestrel", { company: "Kestrel Analytics", title: "Senior Frontend Engineer", created_at: on(-6, 12) }),
];

/** Sample applications, as onboarding gave them to job seekers who signed up before it stopped. */
export const samples = previewApplications(NOW).map((sample) => ({ ...sample, is_sample: true }));

/** An Unscheduled interview of `app`, added `daysAgo`: the order added sets its round number. */
function unscheduledRound(app: string, id: string, fields: Partial<Interview> & Pick<Interview, "category" | "title">, daysAgo: number) {
  return interview(`${app}-${id}`, { application_id: app, at: null, completed: false, created_at: on(-daysAgo, 12), ...fields });
}

/** Through to the next round with no date yet: only an Unscheduled interview ahead. */
export const harbour = active("harbour", {
  company: "Harbour Analytics",
  title: "Senior Engineering Manager",
  location: "hybrid",
  office_days: 2,
  applied_on: dayOf(-24),
  is_waiting: false,
  waiting_since: null,
  interviews: [
    round("harbour", "screen", { category: "recruiter", title: "Recruiter Screen" }, -15, 10),
    round(
      "harbour",
      "manager",
      {
        category: "hiring_manager",
        title: "Hiring Manager",
        what_they_asked: "How do you run a planning cycle?\nTell me about a launch that slipped.",
        takeaway: "Ask who I’d be meeting next, and when they’ll decide.",
      },
      -6,
      13,
    ),
    unscheduledRound(
      "harbour",
      "leadership",
      {
        category: "people_management",
        title: "Leadership",
        prep_notes: "Ask who I’d be meeting.\nHave the org-design story ready.",
      },
      2,
    ),
  ],
});

/** Northwind Labs with a Final Panel confirmed but not booked after its Onsite Loop: both kinds ahead, so it stays scheduled. */
export const northwindWithPanel: Application = {
  ...northwind,
  interviews: [...northwind.interviews, unscheduledRound("northwind", "panel", { category: "decision_maker", title: "Final Panel" }, 1)],
};

/** The search with Unscheduled interviews: Harbour has only one ahead, Northwind has one after a Scheduled one. */
export const unscheduledApplications = [lumen, tilth, northwindWithPanel, fernway, harbour, cobalt, brightwater, plinth];

/**
 * The journey a viewer sees of `apps`: Active applications and Offers, when the other Closed
 * applications' interviews happened, and a number for each company, by first application, as the API gives them.
 */
function journeyOf(apps: Application[]): Journey {
  const byApplied = apps.toSorted((a, b) => a.applied_on.localeCompare(b.applied_on));
  const numbers = new Map<string, number>();
  for (const a of byApplied) {
    const key = a.company.trim().toLowerCase();
    if (!numbers.has(key)) numbers.set(key, numbers.size + 1);
  }
  const companyNumber = (a: Application) => numbers.get(a.company.trim().toLowerCase()) ?? 0;
  return {
    shared_by: user.name,
    first_applied_on: byApplied[0]?.applied_on ?? null,
    applications: byApplied
      .filter((a) => !isClosed(a) || a.outcome === "offer")
      .map((a) => ({
        company: a.company,
        company_number: companyNumber(a),
        title: a.title,
        applied_on: a.applied_on,
        offer: a.outcome === "offer",
        is_waiting: a.is_waiting,
        waiting_since: a.waiting_since,
        interviews: a.interviews.map(({ category, title, at, completed }) => ({ category, title, at, completed })),
      })),
    // The other Closed applications give only when their completed interviews happened, and their company's number.
    other_completed_interviews: apps
      .filter((a) => isClosed(a) && a.outcome !== "offer")
      .flatMap((a) => a.interviews.flatMap((i) => (i.completed && i.at !== null ? [{ at: i.at, company_number: companyNumber(a) }] : [])))
      .toSorted((a, b) => a.at.localeCompare(b.at)),
  };
}

/**
 * The journey a viewer of Alex's share link sees: Active applications and Offers, and when the
 * other Closed applications' interviews happened; nothing private.
 */
export const journey: Journey = journeyOf(applications);

/** The journey with Unscheduled interviews: Harbour's, and none on the calendar. */
export const unscheduledJourney: Journey = journeyOf(unscheduledApplications);

export const SHARE_LINK_ID = "k7Qm2x9PaB";

export const shareLinks: ShareLink[] = [
  {
    id: SHARE_LINK_ID,
    label: "Mom & Dad",
    created_at: on(-4, 20),
    passcode_set_at: on(-4, 20),
    expires_at: on(3, 20),
    last_opened_at: on(0, 8, 12),
    expired: false,
  },
  {
    id: "Hw3tB8rLzQ",
    label: "Career coach",
    created_at: on(-1, 16),
    passcode_set_at: on(-1, 16),
    expires_at: on(6, 16),
    last_opened_at: null,
    expired: false,
  },
  {
    id: "Pz4nV1cXeR",
    label: "Old flatmate",
    created_at: on(-12, 18),
    passcode_set_at: on(-12, 18),
    expires_at: on(-5, 18),
    last_opened_at: on(-9, 21),
    expired: true,
  },
];

export const accessTokens: AccessToken[] = [
  {
    id: "t1",
    name: "Calendar cron job",
    created_at: "2026-09-02T15:00:00Z",
    last_used_at: on(0, 7, 5),
    expires_at: "2027-09-02T15:00:00Z",
    expired: false,
  },
  {
    id: "t2",
    name: "Laptop script",
    created_at: "2025-10-01T15:00:00Z",
    last_used_at: null,
    expires_at: "2026-10-01T15:00:00Z",
    expired: true,
  },
];

export const API_URL = "https://api.bigfoot.example";

/** What each earlier process's rounds asked: the same questions, written a little differently each time. */
type Asked = { screen: string; manager: string; design: string };

/**
 * An earlier process, before the last 90 days: a Recruiter screen and a Hiring manager round passed,
 * then a System design round where it ended, each with what they asked.
 */
function earlier(id: string, company: string, daysAgo: number, takeaway: string | null, asked: Asked) {
  const app = `earlier-${id}`;
  return done(app, "no_offer", daysAgo - 20, {
    company,
    title: "Senior Engineer",
    applied_on: dayOf(-daysAgo),
    cause: "position_filled",
    interviews: [
      round(app, "screen", { category: "recruiter", title: "Recruiter Screen", what_they_asked: asked.screen }, -daysAgo + 5, 10),
      round(app, "manager", { category: "hiring_manager", title: "Hiring Manager", what_they_asked: asked.manager }, -daysAgo + 10, 10),
      round(
        app,
        "design",
        { category: "system_design", title: "System Design", what_they_asked: asked.design, takeaway },
        -daysAgo + 15,
        10,
      ),
    ],
  });
}

/**
 * Three earlier processes, before the last 90 days, each ended after System design with Position
 * filled: Reports rates three categories, System design lowest, and finds 7 questions asked twice or more.
 */
export const ratedApplications: Application[] = [
  ...applications,
  earlier("quarry", "Quarry", 200, "Draw the boxes before the details.", {
    screen: "why are you leaving your current role\nWhat are you looking for next?",
    manager: "Tell me about a time you disagreed with a peer\nHow do you give hard feedback?",
    design: "Design a rate limiter\nHow would you shard this table?",
  }),
  earlier("orbital", "Orbital", 180, null, {
    screen: "Why are you leaving your current role?",
    manager: "Tell me about a time you disagreed with a peer.\nWhat does your ideal team look like?",
    design: "Design a rate limiter.",
  }),
  earlier("parcel", "Parcel", 150, "Start from the read path.", {
    screen: "Why are you leaving your current role?\nWhat are you looking for next?",
    manager: "How do you give hard feedback?\nWhat does your ideal team look like?",
    design: "Design a rate limiter\nHow would you shard this table?\nWhat would you monitor first?",
  }),
];

/**
 * A later process for a Senior role on Greenhouse, with prep notes for its Recruiter screen: a Culture
 * round passed, then a Hiring manager round where it ended, or the Culture round where it ended.
 */
function prepared(id: string, daysAgo: number, culture: { passed: boolean; prepNotes?: string; takeaway?: string }) {
  const app = `prepared-${id}`;
  const cultureRound = round(
    app,
    "culture",
    { category: "culture", title: "Values", prep_notes: culture.prepNotes ?? null, takeaway: culture.takeaway ?? null },
    -daysAgo + 10,
    11,
  );
  return done(app, "no_offer", daysAgo - 20, {
    company: id,
    title: "Senior Engineer",
    location: "hybrid",
    salary: "$160k–$180k",
    posting_url: `https://boards.greenhouse.io/${id.toLowerCase()}/jobs/1`,
    applied_on: dayOf(-daysAgo),
    cause: "rejected",
    interviews: [
      round(app, "screen", { category: "recruiter", title: "Recruiter Screen", prep_notes: "Know why this team." }, -daysAgo + 5, 10),
      cultureRound,
      ...(culture.passed ? [round(app, "manager", { category: "hiring_manager", title: "Hiring Manager" }, -daysAgo + 15, 10)] : []),
    ],
  });
}

/** A Staff role on Ashby, Remote, that never got past applying: Rejected with no interview, or no response. */
function unanswered(id: string, daysAgo: number, rejected: boolean) {
  return done(`staff-${id}`, "no_offer", daysAgo - 20, {
    company: id,
    title: "Staff Engineer",
    location: "remote",
    salary: "$200,000",
    posting_url: `https://jobs.ashbyhq.com/${id.toLowerCase()}/1`,
    applied_on: dayOf(-daysAgo),
    cause: rejected ? "rejected" : "no_response",
  });
}

/**
 * Reports' Improve tab with something to say: five Senior processes, prep notes on most rounds and a
 * Culture takeaway after two Culture rounds not passed; and six Staff roles, two of them answered.
 */
export const improveApplications: Application[] = [
  ...ratedApplications,
  prepared("Fjord", 130, { passed: false, prepNotes: "Read their values page." }),
  prepared("Gable", 120, { passed: false, takeaway: "Bring a story about a disagreement." }),
  prepared("Heron", 110, { passed: true, prepNotes: "The disagreement story." }),
  prepared("Ingot", 100, { passed: true, prepNotes: "The disagreement story." }),
  prepared("Jasper", 90, { passed: false }),
  ...["Kiln", "Lumen", "Moss", "Nettle", "Opal", "Pike"].map((id, i) => unanswered(id, 70 - 3 * i, i < 2)),
];

/**
 * Two rounds in, with System design tomorrow: in `processApplications` its This process card has a
 * chance of an Offer and Next up, the job seeker having passed 1 of 4 System design rounds.
 */
export const marlow = active("marlow", {
  company: "Marlow Robotics",
  title: "Engineering Manager, Autonomy",
  location: "hybrid",
  office_days: 2,
  applied_on: dayOf(-30),
  interviews: [
    round("marlow", "screen", { category: "recruiter", title: "Recruiter Screen" }, -22, 10),
    round("marlow", "manager", { category: "hiring_manager", title: "Hiring Manager" }, -15, 11),
    round("marlow", "design", { category: "system_design", title: "System Design" }, 1, 10),
  ],
});

/**
 * The search with an Offer and enough Closed processes for the offer forecast to give a chance at
 * round 2, rounds usually 5 days apart (so Fernway Health, 13 days on, is Gone quiet), and Marlow
 * Robotics' System design round ahead.
 */
export const processApplications: Application[] = [...ratedApplications, marlow];
