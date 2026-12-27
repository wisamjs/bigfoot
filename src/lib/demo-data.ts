// The Demo's made-up data (GLOSSARY.md, Demo; docs/adr/0015): Robin Park's applications, postings,
// access tokens, and share link, dated from the visitor's own now, in their time zone, so every card
// and report has something to show whatever the day or hour.

import { addDays, format } from "date-fns";
import type { AccessToken, ShareLink } from "@/lib/api";
import type { Application, Cause, Interview, InterviewCategory, Location, Outcome, Posting, Source } from "@/lib/applications";
import type { CurrentUser } from "@/lib/current-user";

/** The stored data's shape: data of any other version is replaced with fresh made-up data. */
export const DEMO_VERSION = 1;

/** A Demo share link: as the Account page lists it, with the passcode it opens with, which stays in this browser. */
export type DemoShareLink = ShareLink & { passcode: string };

export type DemoData = {
  version: typeof DEMO_VERSION;
  /** The visitor's local day the data was made, or last moved forward to: YYYY-MM-DD. */
  madeOn: string;
  applications: Application[];
  postings: Posting[];
  accessTokens: AccessToken[];
  shareLinks: DemoShareLink[];
  /** The share links this browser has opened, each with the passcode_set_at it opened with, as a viewer's cookie is. */
  opened: Record<string, string>;
};

/** The Demo's made-up job seeker, who owns its data. */
export const DEMO_USER: CurrentUser = {
  id: "demo",
  name: "Robin Park",
  firstName: "Robin",
  email: "robin@example.com",
  image: null,
};

/** The visitor's local day, YYYY-MM-DD. */
export function localDay(now: Date): string {
  return format(now, "yyyy-MM-dd");
}

/** A day `days` from `today`'s, YYYY-MM-DD. */
function day(today: Date, days: number): string {
  return localDay(addDays(today, days));
}

/** `hour`:`minute` local time, `days` from `today`, as an ISO timestamp. */
function at(today: Date, days: number, hour = 9, minute = 0): string {
  const when = addDays(today, days);
  when.setHours(hour, minute, 0, 0);
  return when.toISOString();
}

type Notes = Partial<Pick<Interview, "what_they_asked" | "how_it_went" | "takeaway" | "prep_notes">>;

type InterviewSpec = {
  category: InterviewCategory;
  title: string;
  /** Days from today, or null for an Unscheduled interview. */
  on: number | null;
  hour?: number;
  minute?: number;
  /** Days from today it was added: its booking, which Reports reads as the first reply. */
  booked: number;
  cancelled?: boolean;
  people?: [role: string, name: string | null][];
} & Notes;

type ApplicationSpec = {
  company: string;
  title: string;
  applied: number;
  source: Source;
  location?: Location;
  officeDays?: number;
  salary?: string;
  url?: string;
  closed?: { on: number; outcome: Outcome; cause: Cause | null; note?: string };
  interviews?: InterviewSpec[];
};

/** Robin's applications, each date in days from today: in progress, waiting, ghosted, and closed. */
const APPLICATIONS: ApplicationSpec[] = [
  {
    company: "Larchmont Labs",
    title: "Senior Frontend Engineer",
    applied: -24,
    source: "referral",
    location: "hybrid",
    officeDays: 2,
    salary: "$150k–$170k",
    url: "https://careers.example.com/larchmont/senior-frontend-engineer",
    interviews: [
      {
        category: "recruiter",
        title: "Recruiter call",
        on: -17,
        hour: 11,
        booked: -20,
        people: [["Recruiter", "Dana Whitlock"]],
        what_they_asked: "Why Larchmont?\nTell me about a project you’re proud of\nSalary expectations",
        how_it_went: "Friendly and quick. They liked the design system work.",
        prep_notes: "Read their engineering blog. Have the design system story ready.",
        takeaway: "Have a one-line answer ready for why this company.",
      },
      {
        category: "technical",
        title: "Coding interview",
        on: -10,
        hour: 14,
        booked: -15,
        people: [["Engineer", "Priya Natarajan"]],
        what_they_asked: "Build an autocomplete with debounced search\nHow would you test it?",
        prep_notes: "Practise two medium problems a day this week.",
        how_it_went: "Finished with time to spare, but I forgot keyboard navigation at first.",
        takeaway: "Say accessibility out loud before they ask.",
      },
      {
        category: "system_design",
        title: "System design",
        on: 1,
        hour: 10,
        booked: -5,
        people: [["Staff Engineer", "Marcus Bell"]],
        prep_notes:
          "Design a page of live charts that loads fast on slow networks.\n\nTalk through caching, pagination, and what to show while loading.",
      },
      { category: "decision_maker", title: "Final with the CTO", on: null, booked: -2 },
    ],
  },
  {
    company: "Copperleaf Health",
    title: "Product Engineer",
    applied: -13,
    source: "posting",
    location: "remote",
    salary: "$135k",
    interviews: [
      {
        category: "recruiter",
        title: "Intro call",
        on: -1,
        hour: 14,
        booked: -8,
        what_they_asked: "Tell me about a project you’re proud of\nHow do you work with designers?",
        prep_notes: "Lead with the onboarding redesign and its numbers.",
        how_it_went: "Good energy. Next is the hiring manager.",
        takeaway: "Lead with the outcome, then the details.",
      },
      {
        category: "hiring_manager",
        title: "Hiring manager",
        on: 3,
        hour: 11,
        booked: -1,
        people: [["Engineering Manager", "Sam Ortega"]],
        prep_notes: "Ask how the team decides what to build next.\nBring the onboarding story.",
      },
    ],
  },
  {
    company: "Fernwood Analytics",
    title: "Full-stack Developer",
    applied: -28,
    source: "recruiter",
    location: "in_office",
    interviews: [
      { category: "recruiter", title: "Recruiter call", on: -22, hour: 10, booked: -25, how_it_went: "Short and clear." },
      {
        category: "technical",
        title: "Take-home review",
        on: -15,
        hour: 15,
        booked: -20,
        what_they_asked: "Walk us through your take-home\nWhat would you change with more time?",
        takeaway: "Keep a list of trade-offs while building the take-home.",
      },
      { category: "collaboration", title: "Pairing session", on: -8, hour: 13, booked: -13, cancelled: true },
      {
        category: "project_deep_dive",
        title: "Project deep dive",
        on: 6,
        hour: 15,
        minute: 30,
        booked: -4,
        prep_notes: "Pick the reporting rewrite. Numbers: load time down from 6 s to 1.5 s.",
      },
    ],
  },
  {
    company: "Quillstone",
    title: "Staff Engineer",
    applied: -42,
    source: "referral",
    location: "remote",
    salary: "$185k",
    closed: { on: -2, outcome: "offer", cause: null, note: "$185k base, starting in January. They’d like an answer by next Friday." },
    interviews: [
      {
        category: "recruiter",
        title: "Recruiter call",
        on: -36,
        hour: 10,
        booked: -39,
        what_they_asked: "Tell me about a project you’re proud of\nWhat’s your notice period?",
        how_it_went: "Easy chat about the role.",
      },
      {
        category: "technical",
        title: "Coding interview",
        on: -29,
        hour: 13,
        booked: -34,
        what_they_asked: "Merge overlapping intervals\nWhat’s the complexity?\nHow would you test it?",
        how_it_went: "Solid.",
        prep_notes: "Interval problems, then heaps.",
      },
      {
        category: "system_design",
        title: "System design",
        on: -21,
        hour: 11,
        booked: -27,
        what_they_asked: "Design a rate limiter",
        takeaway: "Start with the numbers before drawing boxes.",
        prep_notes: "Rate limiting, caching, and queues. Draw it on paper first.",
      },
      { category: "culture", title: "Values interview", on: -12, hour: 16, booked: -18, how_it_went: "Felt like a real conversation." },
    ],
  },
  { company: "Brightmoss", title: "Frontend Engineer", applied: -4, source: "posting", location: "hybrid", officeDays: 3 },
  {
    company: "Tidewater Robotics",
    title: "Senior Software Engineer",
    applied: -35,
    source: "cold_contact",
    location: "in_office",
    interviews: [
      { category: "recruiter", title: "Recruiter call", on: -29, hour: 9, minute: 30, booked: -32 },
      {
        category: "technical",
        title: "Technical screen",
        on: -22,
        hour: 14,
        booked: -27,
        what_they_asked: "Debounce versus throttle\nHow does the event loop work?",
        how_it_went: "They said they’d be in touch within a week.",
      },
    ],
  },
  { company: "Harbourline", title: "UI Engineer", applied: -40, source: "posting", location: "remote" },
  { company: "Mossgrove", title: "Frontend Developer", applied: -19, source: "posting" },
  {
    company: "Pinecrest Data",
    title: "Software Engineer",
    applied: -9,
    source: "recruiter",
    location: "remote",
    interviews: [
      {
        category: "recruiter",
        title: "Recruiter call",
        on: -3,
        hour: 9,
        minute: 30,
        booked: -6,
        what_they_asked: "What’s your notice period?",
        how_it_went: "They’ll send the next steps this week.",
      },
    ],
  },
  {
    company: "Juniper Freight",
    title: "Senior Frontend Engineer",
    applied: -11,
    source: "referral",
    location: "hybrid",
    officeDays: 1,
    interviews: [{ category: "recruiter", title: "Recruiter call", on: 9, hour: 12, booked: -2 }],
  },
  {
    company: "Ridgeback Games",
    title: "Gameplay UI Engineer",
    applied: -15,
    source: "posting",
    interviews: [
      {
        category: "recruiter",
        title: "Recruiter call",
        on: -6,
        hour: 10,
        booked: -10,
        how_it_went: "Lots of questions about games I play.",
      },
      { category: "technical", title: "Coding interview", on: 12, hour: 13, booked: -3 },
    ],
  },
  { company: "Lindenhall", title: "Frontend Engineer", applied: 0, source: "posting", location: "remote" },
  {
    company: "Silverbirch",
    title: "Frontend Engineer",
    applied: -50,
    source: "posting",
    closed: { on: -33, outcome: "no_offer", cause: "rejected", note: "They went with someone with more mobile experience." },
    interviews: [
      { category: "recruiter", title: "Recruiter call", on: -44, hour: 11, booked: -47 },
      {
        category: "technical",
        title: "Coding interview",
        on: -37,
        hour: 14,
        booked: -42,
        what_they_asked: "Build a modal that traps focus",
        takeaway: "Practise the focus-trap question.",
      },
    ],
  },
  {
    company: "Orchard Pay",
    title: "Senior Engineer",
    applied: -53,
    source: "referral",
    closed: { on: -28, outcome: "no_offer", cause: "rejected" },
    interviews: [
      { category: "recruiter", title: "Recruiter call", on: -47, hour: 10, booked: -50 },
      { category: "technical", title: "Coding interview", on: -40, hour: 15, booked: -45 },
      {
        category: "system_design",
        title: "System design",
        on: -32,
        hour: 13,
        booked: -38,
        what_they_asked: "Design a payments ledger",
        takeaway: "Start with the numbers before drawing boxes.",
      },
    ],
  },
  {
    company: "Glacier Notes",
    title: "Product Engineer",
    applied: -46,
    source: "posting",
    closed: { on: -20, outcome: "no_offer", cause: "no_response" },
  },
  {
    company: "Saltmarsh Bio",
    title: "Software Developer",
    applied: -38,
    source: "recruiter",
    closed: { on: -30, outcome: "no_offer", cause: "withdrawn", note: "The commute would have been two hours a day." },
    interviews: [{ category: "recruiter", title: "Recruiter call", on: -33, hour: 16, booked: -36 }],
  },
  {
    company: "Kettle & Co",
    title: "Frontend Engineer",
    applied: -31,
    source: "posting",
    closed: { on: -24, outcome: "no_offer", cause: "position_filled" },
    interviews: [{ category: "recruiter", title: "Recruiter call", on: -26, hour: 11, booked: -29 }],
  },
  {
    company: "Maplecrest",
    title: "Frontend Engineer",
    applied: -34,
    source: "referral",
    location: "remote",
    closed: { on: -18, outcome: "no_offer", cause: "rejected" },
    interviews: [
      {
        category: "recruiter",
        title: "Recruiter call",
        on: -29,
        hour: 15,
        booked: -31,
        what_they_asked: "Tell me about a project you’re proud of",
      },
      { category: "technical", title: "Coding interview", on: -22, hour: 11, booked: -27, what_they_asked: "What’s the complexity?" },
    ],
  },
  {
    company: "Wrenfield",
    title: "UI Developer",
    applied: -55,
    source: "cold_contact",
    closed: { on: -39, outcome: "no_offer", cause: "rejected" },
    interviews: [
      { category: "recruiter", title: "Recruiter call", on: -49, hour: 10, booked: -52 },
      { category: "hiring_manager", title: "Hiring manager", on: -42, hour: 14, booked: -47 },
    ],
  },
];

const POSTINGS: (Pick<Posting, "company" | "title"> & { saved: number; url?: string; location?: Location; salary?: string })[] = [
  {
    company: "Alderbrook Studio",
    title: "Design Engineer",
    saved: -3,
    url: "https://careers.example.com/alderbrook/design-engineer",
    location: "remote",
    salary: "$140k",
  },
  { company: "Thistle Robotics", title: "Frontend Engineer", saved: -6, location: "hybrid" },
  { company: "Bramblewood", title: "Senior UI Engineer", saved: -10 },
];

function interview(today: Date, appId: string, spec: InterviewSpec, index: number): Interview {
  const booked = at(today, spec.booked);
  const id = `${appId}-i${index + 1}`;
  return {
    id,
    application_id: appId,
    category: spec.category,
    title: spec.title,
    at: spec.on === null ? null : at(today, spec.on, spec.hour, spec.minute),
    cancelled: spec.cancelled ?? false,
    what_they_asked: spec.what_they_asked ?? null,
    how_it_went: spec.how_it_went ?? null,
    takeaway: spec.takeaway ?? null,
    prep_notes: spec.prep_notes ?? null,
    participants: (spec.people ?? []).map(([role, name], i) => ({ id: `${id}-p${i + 1}`, role, name })),
    // Derived on every read (deriveApplication), as the API does.
    completed: false,
    created_at: booked,
    updated_at: booked,
  };
}

/** How an application ended, or that it hasn't. */
function ending(
  today: Date,
  closed: ApplicationSpec["closed"],
): Pick<Application, "status" | "outcome" | "cause" | "closed_on" | "outcome_note"> {
  if (!closed) return { status: "active", outcome: null, cause: null, closed_on: null, outcome_note: null };
  return {
    status: "closed",
    outcome: closed.outcome,
    cause: closed.cause,
    closed_on: day(today, closed.on),
    outcome_note: closed.note ?? null,
  };
}

function application(today: Date, spec: ApplicationSpec, index: number): Application {
  const id = `demo-application-${String(index + 1).padStart(2, "0")}`;
  const created = at(today, spec.applied, 8);
  return {
    id,
    company: spec.company,
    title: spec.title,
    posting_url: spec.url ?? null,
    location: spec.location ?? null,
    office_days: spec.officeDays ?? null,
    salary: spec.salary ?? null,
    applied_on: day(today, spec.applied),
    source: spec.source,
    ...ending(today, spec.closed),
    interviews: (spec.interviews ?? []).map((i, n) => interview(today, id, i, n)),
    is_waiting: false,
    waiting_since: null,
    is_sample: false,
    created_at: created,
    updated_at: created,
  };
}

/** Fresh made-up data, every date counted from `now`'s local day. */
export function demoData(now: Date): DemoData {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return {
    version: DEMO_VERSION,
    madeOn: localDay(now),
    applications: APPLICATIONS.map((spec, i) => application(today, spec, i)),
    postings: POSTINGS.map(({ saved, url, location, salary, ...posting }, i) => ({
      ...posting,
      id: `demo-posting-${i + 1}`,
      posting_url: url ?? null,
      location: location ?? null,
      office_days: location === "hybrid" ? 2 : null,
      salary: salary ?? null,
      is_sample: false,
      created_at: at(today, saved, 19),
      updated_at: at(today, saved, 19),
    })),
    accessTokens: [
      {
        id: "demo-token-1",
        name: "Weekly backup script",
        created_at: at(today, -20, 18),
        last_used_at: at(today, -1, 6),
        expires_at: at(today, 345, 18),
        expired: false,
      },
      {
        id: "demo-token-2",
        name: "Chrome extension",
        created_at: at(today, -5, 12),
        last_used_at: null,
        expires_at: at(today, 360, 12),
        expired: false,
      },
    ],
    shareLinks: [
      {
        id: "demoFamily",
        label: "Family",
        created_at: at(today, -2, 20),
        passcode_set_at: at(today, -2, 20),
        expires_at: at(today, 5, 20),
        last_opened_at: at(today, -1, 19, 15),
        expired: false,
        passcode: "maple-syrup-trail",
      },
    ],
    opened: {},
  };
}

/** `timestamp` moved `days` local days later, keeping its time of day. */
function laterTimestamp(timestamp: string, days: number): string {
  return addDays(new Date(timestamp), days).toISOString();
}

/** `value` moved `days` later: a YYYY-MM-DD day as a day, a timestamp as a timestamp; null stays null. */
function later<T extends string | null>(value: T, days: number): T {
  if (value === null) return value;
  return (value.length === 10 ? localDay(addDays(new Date(`${value}T00:00`), days)) : laterTimestamp(value, days)) as T;
}

/**
 * Every date in `data` moved `days` later, the visitor's own changes included, so a Demo opened on
 * a later day still has its interviews ahead.
 */
export function moveForward(data: DemoData, days: number): DemoData {
  const stamps = <T extends { created_at: string; updated_at?: string }>(item: T): T => ({
    ...item,
    created_at: later(item.created_at, days),
    ...(item.updated_at === undefined ? {} : { updated_at: later(item.updated_at, days) }),
  });
  return {
    ...data,
    madeOn: later(data.madeOn, days),
    applications: data.applications.map((app) => ({
      ...stamps(app),
      applied_on: later(app.applied_on, days),
      closed_on: later(app.closed_on, days),
      waiting_since: later(app.waiting_since, days),
      interviews: app.interviews.map((i) => ({ ...stamps(i), at: later(i.at, days) })),
    })),
    postings: data.postings.map(stamps),
    accessTokens: data.accessTokens.map((token) => ({
      ...stamps(token),
      last_used_at: later(token.last_used_at, days),
      expires_at: later(token.expires_at, days),
    })),
    shareLinks: data.shareLinks.map((link) => ({
      ...stamps(link),
      passcode_set_at: later(link.passcode_set_at, days),
      expires_at: later(link.expires_at, days),
      last_opened_at: later(link.last_opened_at, days),
    })),
    opened: Object.fromEntries(Object.entries(data.opened).map(([id, set]) => [id, later(set, days)])),
  };
}
