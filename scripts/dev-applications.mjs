#!/usr/bin/env node
// Adds or removes (`add`, `remove`) a fixed set of applications for the dev-session test user, so
// Home can be seen filled. API_URL is read per call, so playwright.config.mts can point it at the
// API a browser check uses. These are dev fixtures, not sample applications (GLOSSARY.md).
import { apiToken } from "./dev-api-token.mjs";
import { TEST_JOB_SEEKER_ID } from "./dev-session.mjs";

/** A request to the API as `jobSeekerId`, with the token the Next.js server would send. */
export async function call(jobSeekerId, method, path, body) {
  const apiBase = process.env.API_URL ?? "http://localhost:8000";
  const res = await fetch(`${apiBase}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${await apiToken(jobSeekerId)}`,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

/** `days` from today at `hour` local time, so the interviews calendar always lists future interviews. */
function at(days, hour) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

// Interviews are [category, title, days from today, hour, other fields]; negative days are completed. Every one has a
// date and time (docs/adr/0009), and its participants (PARTICIPANTS).
function applications() {
  const applied_on = at(-14, 9).slice(0, 10);
  return [
    { company: "Notion", title: "Full-stack Engineer", location: "remote", interviews: [["recruiter", "Recruiter Screen", 1, 15]] },
    {
      company: "Datadog",
      title: "Software Engineer",
      location: "hybrid",
      office_days: 3,
      interviews: [
        ["recruiter", "Recruiter Screen", -5, 11],
        ["technical", "Technical", 2, 14],
      ],
    },
    {
      company: "Figma",
      title: "Senior Engineer",
      location: "in_office",
      interviews: [
        ["technical", "Technical", -3, 10],
        ["system_design", "Retrospective System Design", 5, 10],
      ],
    },
    {
      company: "Linear",
      title: "Product Engineer",
      location: "hybrid",
      office_days: 2,
      interviews: [
        ["hiring_manager", "Hiring Manager", -4, 13],
        ["culture", "Values", 6, 11],
      ],
    },
    { company: "Airtable", title: "Frontend Engineer", interviews: [["hiring_manager", "Hiring Manager", 2, 10]] },
    {
      company: "Asana",
      title: "Software Engineer",
      interviews: [
        ["recruiter", "Recruiter Screen", -2, 9],
        ["technical", "Technical", 2, 16],
        ["people_management", "Leadership", 9, 16],
      ],
    },
    // A long title, so captures and a11y always see how a title wraps beside its date.
    {
      company: "Okta",
      title: "Engineering Manager",
      interviews: [
        ["decision_maker", "Strategic Alignment with Sr Director", 3, 16],
        ["system_design", "BE System Design", 4, 11],
      ],
    },
    { company: "Stripe", title: "Software Engineer II", location: "remote", interviews: [] },
    // Applied a month ago with no reply: Ghosted, so Reports shows its Needs a nudge card.
    { company: "Dropbox", title: "Senior Software Engineer", location: "remote", applied_on: at(-30, 9).slice(0, 10), interviews: [] },
    { company: "Shopify", title: "Senior Developer", location: "hybrid", interviews: [["recruiter", "Informal Chat", -1, 12]] },
    {
      company: "Ramp",
      title: "Staff Engineer",
      status: "closed",
      outcome: "offer",
      interviews: [["hiring_manager", "Final Onsite", -6, 10]],
    },
    // Closed today (the API dates it), with an outcome note, so its outcome card shows every part.
    {
      company: "Vercel",
      title: "Frontend Engineer",
      status: "closed",
      outcome: "no_offer",
      cause: "rejected",
      outcome_note: "They went with an internal candidate.",
      interviews: [["technical", "Technical", -8, 10]],
    },
    {
      company: "Plaid",
      title: "Software Engineer",
      status: "closed",
      outcome: "no_offer",
      cause: "withdrawn",
      // Withdrawn with the next round booked: it's kept, Cancelled, with its date (docs/adr/0014).
      interviews: [
        ["recruiter", "Recruiter Screen", -10, 10],
        ["technical", "Technical", 3, 10, { cancelled: true }],
      ],
    },
    // Each has a salary, which the application page hides behind Reveal.
  ].map((a) => ({ applied_on, salary: "$150k–$180k", ...a }));
}

/**
 * Who each category's interview is with: a recruiter screen meets the recruiter, and every other
 * interview the same named engineering manager (so an application's second interview offers someone
 * met before) and someone known only by role.
 */
// Postings, saved to apply to: the postings list and a posting page.
const POSTINGS = [
  {
    company: "Ramp",
    title: "Senior Frontend Engineer",
    location: "remote",
    salary: "$180k–$210k",
    posting_url: "https://jobs.ashbyhq.com/ramp/senior-frontend-engineer",
  },
  { company: "Plaid", title: "Software Engineer, Platform" },
];

const PARTICIPANTS = {
  recruiter: [{ role: "Recruiter", name: "Dana Lee" }],
  other: [
    { role: "Engineering Manager", name: "Sam Okafor" },
    { role: "Staff Engineer", name: null },
  ],
};

/** An interview's notes: every completed one has interview notes, so cards show the notes mark, and
 * technical ones prep notes, so the Before card and the folded prep notes show. */
function interviewNotes(category, days) {
  const notes = {};
  if (days < 0) {
    notes.what_they_asked = "Tell me about a past project.\nHow do you test your work?";
    notes.how_it_went = "Went well. Asked about past projects.";
    notes.takeaway = "Have a question ready about the team.";
  }
  if (category === "technical") notes.prep_notes = "Review the caching chapter.\nDraw the diagram first.\nAsk about the on-call rotation.";
  return notes;
}

export async function addTestApplications(jobSeekerId = TEST_JOB_SEEKER_ID) {
  const existing = await call(jobSeekerId, "GET", "/applications");
  if (existing.length) {
    throw new Error(
      `The test user already has ${existing.length} applications. ` +
        "Run `node scripts/dev-applications.mjs remove` first if they can go.",
    );
  }
  for (const { interviews, ...fields } of applications()) {
    const application = await call(jobSeekerId, "POST", "/applications", fields);
    // Participants already on this application, by role, so a later interview sends them by id.
    const met = new Map();
    for (const [category, title, days, hour, extra = {}] of interviews) {
      const people = PARTICIPANTS[category === "recruiter" ? "recruiter" : "other"];
      const participants = people.map((p) => (met.has(p.role) ? { id: met.get(p.role), ...p } : p));
      const body = { ...interviewNotes(category, days), category, title, at: at(days, hour), participants, ...extra };
      const added = await call(jobSeekerId, "POST", `/applications/${application.id}/interviews`, body);
      for (const p of added.participants) met.set(p.role, p.id);
    }
  }
  for (const posting of POSTINGS) await call(jobSeekerId, "POST", "/postings", posting);
}

export async function removeTestApplications(jobSeekerId = TEST_JOB_SEEKER_ID) {
  const existing = await call(jobSeekerId, "GET", "/applications");
  for (const a of existing) await call(jobSeekerId, "DELETE", `/applications/${a.id}`);
  for (const p of await call(jobSeekerId, "GET", "/postings")) await call(jobSeekerId, "DELETE", `/postings/${p.id}`);
  return existing.length;
}

/** Revokes every access token `jobSeekerId` has, including any a page state created. */
async function removeTestAccessTokens(jobSeekerId) {
  const existing = await call(jobSeekerId, "GET", "/me/access-tokens");
  for (const t of existing) await call(jobSeekerId, "DELETE", `/me/access-tokens/${t.id}`);
}

/** The test share link's passcode, which scripts/pages.mjs types to open its journey. */
export const TEST_PASSCODE = "maple-river-42";

/** Stops every share link `jobSeekerId` has, including any a page state created. */
async function removeTestShareLinks(jobSeekerId) {
  const existing = await call(jobSeekerId, "GET", "/me/share-links");
  for (const link of existing) await call(jobSeekerId, "DELETE", `/me/share-links/${link.id}`);
}

/**
 * Runs `fn` with `jobSeekerId` holding exactly these applications, one access token and one Share
 * link (so the Account page has one of each to list, change and stop), emptied again afterwards.
 */
export async function withTestApplications(jobSeekerId, fn) {
  // Clear anything a crashed run left.
  await removeTestApplications(jobSeekerId);
  await removeTestAccessTokens(jobSeekerId);
  await removeTestShareLinks(jobSeekerId);
  await addTestApplications(jobSeekerId);
  await call(jobSeekerId, "POST", "/me/access-tokens", { name: "Calendar cron job" });
  await call(jobSeekerId, "POST", "/me/share-links", {
    label: "Mom & Dad",
    passcode: TEST_PASSCODE,
    shared_by: "Test User",
  });
  try {
    return await fn();
  } finally {
    await removeTestApplications(jobSeekerId);
    await removeTestAccessTokens(jobSeekerId);
    await removeTestShareLinks(jobSeekerId);
  }
}

/**
 * Runs `fn` with `jobSeekerId` holding no applications, so Home shows its empty states.
 * Onboarded first, so the Account page finds their record.
 */
export async function withNoApplications(jobSeekerId, fn) {
  await call(jobSeekerId, "POST", "/me/onboard");
  await removeTestApplications(jobSeekerId);
  return fn();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const command = process.argv[2];
  if (command === "add") {
    await addTestApplications();
    console.log(`Added ${applications().length} applications for the test user.`);
  } else if (command === "remove") {
    console.log(`Removed ${await removeTestApplications()} applications for the test user.`);
  } else {
    console.error("Usage: node scripts/dev-applications.mjs add|remove");
    process.exit(1);
  }
}
