// The Demo's changes (docs/adr/0015): what the API does to a job seeker's data, done to the Demo's
// in the browser. Each takes the data and gives back new data, so the store can save and announce it.

import type { AccessToken } from "@/lib/api";
import type {
  Application,
  ApplicationChanges,
  Interview,
  InterviewAnswer,
  InterviewFields,
  NewApplication,
  NewPosting,
  Posting,
  PostingFields,
} from "@/lib/applications";
import { localDay, type DemoData, type DemoShareLink } from "@/lib/demo-data";

/** What a change makes up as it goes: ids and secrets, and the time. A test passes fixed ones. */
export type Maker = { now: Date; id: () => string; secret: (length: number) => string };

const URL_SAFE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";

/** The browser's own: random ids and secrets, and the clock. */
export function browserMaker(): Maker {
  return {
    now: new Date(),
    id: () => crypto.randomUUID(),
    secret: (length) => Array.from(crypto.getRandomValues(new Uint8Array(length)), (n) => URL_SAFE[n % URL_SAFE.length]).join(""),
  };
}

/** How long a share link opens after it is made or renewed, as the API sets it. */
const SHARE_LINK_DAYS = 7;

function daysLater(now: Date, days: number): string {
  return new Date(now.getTime() + days * 86_400_000).toISOString();
}

function updateApplications(data: DemoData, id: string, change: (app: Application) => Application): DemoData {
  return { ...data, applications: data.applications.map((app) => (app.id === id ? change(app) : app)) };
}

export function addApplication(fields: NewApplication & Partial<Pick<Application, "posting_url">>, make: Maker): Application {
  const stamp = make.now.toISOString();
  return {
    id: make.id(),
    company: fields.company,
    title: fields.title,
    posting_url: fields.posting_url ?? null,
    location: null,
    office_days: null,
    salary: null,
    applied_on: fields.applied_on,
    source: fields.source ?? "posting",
    status: "active",
    outcome: null,
    cause: null,
    closed_on: null,
    outcome_note: null,
    interviews: [],
    is_waiting: true,
    waiting_since: fields.applied_on,
    is_sample: false,
    created_at: stamp,
    updated_at: stamp,
  };
}

export function addPosting(fields: NewPosting & Partial<Pick<Posting, "posting_url">>, make: Maker): Posting {
  const stamp = make.now.toISOString();
  return {
    id: make.id(),
    company: fields.company,
    title: fields.title,
    posting_url: fields.posting_url ?? null,
    location: null,
    office_days: null,
    salary: null,
    is_sample: false,
    created_at: stamp,
    updated_at: stamp,
  };
}

/** Leaving Hybrid clears the office days, as the API does. */
function settleLocation<T extends Partial<Pick<Application, "location" | "office_days">>>(changes: T): T {
  return "location" in changes && changes.location !== "hybrid" ? { office_days: null, ...changes } : changes;
}

export function changePosting(data: DemoData, id: string, changes: Partial<PostingFields>, make: Maker): DemoData {
  return {
    ...data,
    postings: data.postings.map((p) => (p.id === id ? { ...p, ...settleLocation(changes), updated_at: make.now.toISOString() } : p)),
  };
}

/** Mark applied: the posting becomes an Active application with the same id, applied on `appliedOn`. */
export function markApplied(data: DemoData, id: string, appliedOn: string, make: Maker): DemoData {
  const posting = data.postings.find((p) => p.id === id);
  if (!posting) return data;
  const app: Application = {
    ...addApplication({ company: posting.company, title: posting.title, applied_on: appliedOn, posting_url: posting.posting_url }, make),
    id: posting.id,
    location: posting.location,
    office_days: posting.office_days,
    salary: posting.salary,
    is_sample: posting.is_sample,
    created_at: posting.created_at,
  };
  return { ...data, postings: data.postings.filter((p) => p.id !== id), applications: [...data.applications, app] };
}

export function removePosting(data: DemoData, id: string): DemoData {
  return { ...data, postings: data.postings.filter((p) => p.id !== id) };
}

export function removeApplication(data: DemoData, id: string): DemoData {
  return { ...data, applications: data.applications.filter((app) => app.id !== id) };
}

/**
 * Reopening clears the outcome, cause, closed date, and outcome note; closing dates it today unless
 * a closed date is sent, as the API's _settle_status does.
 */
function settleStatus(app: Application, changes: Partial<Application>, today: string): Partial<Application> {
  if (changes.status === "active") return { outcome: null, cause: null, closed_on: null, outcome_note: null, ...changes };
  if (changes.status === "closed" && app.status !== "closed" && !("closed_on" in changes)) {
    const applied = changes.applied_on ?? app.applied_on;
    return { closed_on: applied <= today ? today : null, ...changes };
  }
  return changes;
}

/**
 * Closing: each answer dates its interview, keeps its date, or makes it Cancelled; an interview still
 * ahead that no answer covers becomes Cancelled, as the API's _settle_interviews does.
 */
function settleInterviews(interviews: Interview[], answers: InterviewAnswer[], now: Date): Interview[] {
  const byId = new Map(answers.map((answer) => [answer.id, answer]));
  return interviews.map((interview) => {
    const answer = byId.get(interview.id);
    if (answer?.cancelled) return { ...interview, cancelled: true };
    if (answer) return { ...interview, at: answer.at, cancelled: false };
    const ahead = interview.at === null || Date.parse(interview.at) > now.getTime();
    return ahead && !interview.cancelled ? { ...interview, cancelled: true } : interview;
  });
}

export function changeApplication(
  data: DemoData,
  id: string,
  { interviews: answers, ...changes }: ApplicationChanges,
  make: Maker,
): DemoData {
  return updateApplications(data, id, (app) => {
    const closing = changes.status === "closed" && app.status !== "closed";
    const settled = settleLocation(settleStatus(app, changes, localDay(make.now)));
    return {
      ...app,
      ...settled,
      interviews: closing ? settleInterviews(app.interviews, answers ?? [], make.now) : app.interviews,
      updated_at: make.now.toISOString(),
    };
  });
}

/** An interview's participants as saved: each keeps its id, and a new one gets one. */
function participants(fields: Pick<InterviewFields, "participants">, make: Maker): Interview["participants"] {
  return fields.participants.map(({ id, role, name }) => ({ id: id ?? make.id(), role, name }));
}

/** The fields an interview is saved with: `noDate` sends no date, and a form's fields keep only what Interview holds. */
function interviewValues({ noDate, participants: people, ...fields }: Partial<InterviewFields>, make: Maker): Partial<Interview> {
  return {
    ...fields,
    ...(noDate ? { at: null } : {}),
    ...(people ? { participants: participants({ participants: people }, make) } : {}),
  };
}

export function addInterview(data: DemoData, applicationId: string, fields: Partial<InterviewFields>, make: Maker): DemoData {
  const stamp = make.now.toISOString();
  return updateApplications(data, applicationId, (app) => ({
    ...app,
    interviews: [
      ...app.interviews,
      {
        id: make.id(),
        application_id: applicationId,
        category: "recruiter",
        title: "Interview",
        at: null,
        cancelled: false,
        what_they_asked: null,
        how_it_went: null,
        takeaway: null,
        prep_notes: null,
        participants: [],
        completed: false,
        created_at: stamp,
        updated_at: stamp,
        ...interviewValues(fields, make),
      },
    ],
    updated_at: stamp,
  }));
}

export function changeInterview(
  data: DemoData,
  applicationId: string,
  id: string,
  changes: Partial<InterviewFields>,
  make: Maker,
): DemoData {
  return updateApplications(data, applicationId, (app) => ({
    ...app,
    interviews: app.interviews.map((i) =>
      i.id === id ? { ...i, ...interviewValues(changes, make), updated_at: make.now.toISOString() } : i,
    ),
  }));
}

export function removeInterview(data: DemoData, applicationId: string, id: string): DemoData {
  return updateApplications(data, applicationId, (app) => ({ ...app, interviews: app.interviews.filter((i) => i.id !== id) }));
}

/** A new access token and its secret, shown once. It starts `demo_`, which the API never accepts. */
export function addAccessToken(name: string, make: Maker): AccessToken & { token: string } {
  const created = make.now.toISOString();
  return {
    id: make.id(),
    name,
    created_at: created,
    last_used_at: null,
    expires_at: daysLater(make.now, 365),
    expired: false,
    token: `demo_${make.secret(32)}`,
  };
}

export function removeAccessToken(data: DemoData, id: string): DemoData {
  return { ...data, accessTokens: data.accessTokens.filter((token) => token.id !== id) };
}

export function addShareLink(label: string, passcode: string, make: Maker): DemoShareLink {
  const created = make.now.toISOString();
  return {
    id: make.secret(10),
    label,
    created_at: created,
    passcode_set_at: created,
    expires_at: daysLater(make.now, SHARE_LINK_DAYS),
    last_opened_at: null,
    expired: false,
    passcode,
  };
}

function updateShareLink(data: DemoData, id: string, change: (link: DemoShareLink) => DemoShareLink): DemoData {
  return { ...data, shareLinks: data.shareLinks.map((link) => (link.id === id ? change(link) : link)) };
}

/** Renew: opens for 7 days from now, keeping its link and passcode. */
export function renewShareLink(data: DemoData, id: string, make: Maker): DemoData {
  return updateShareLink(data, id, (link) => ({ ...link, expires_at: daysLater(make.now, SHARE_LINK_DAYS), expired: false }));
}

/** A new passcode signs this browser's viewer out, as it does every viewer. */
export function changePasscode(data: DemoData, id: string, passcode: string, make: Maker): DemoData {
  return updateShareLink(data, id, (link) => ({ ...link, passcode, passcode_set_at: make.now.toISOString() }));
}

/** `record` without `key`. */
function without(record: Record<string, string>, key: string): Record<string, string> {
  return Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));
}

export function removeShareLink(data: DemoData, id: string): DemoData {
  return { ...data, shareLinks: data.shareLinks.filter((link) => link.id !== id), opened: without(data.opened, id) };
}

/** The right passcode opens the link in this browser, and counts as a view. */
export function openShareLink(data: DemoData, id: string, make: Maker): DemoData {
  const link = data.shareLinks.find((l) => l.id === id);
  if (!link) return data;
  return {
    ...updateShareLink(data, id, (l) => ({ ...l, last_opened_at: make.now.toISOString() })),
    opened: { ...data.opened, [id]: link.passcode_set_at },
  };
}

/** Lock: this browser has to type the passcode again. */
export function lockShareLink(data: DemoData, id: string): DemoData {
  return { ...data, opened: without(data.opened, id) };
}

/** Job boards whose links name the company first in the path: `jobs.ashbyhq.com/<company>/…`. */
const BOARDS = ["ashbyhq.com", "greenhouse.io", "lever.co", "workable.com"];

/** `words-like-this` as Words Like This. */
function titleCase(slug: string): string {
  return slug
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Add from a posting link, in the Demo: a made-up company and title from the link itself, with
 * nothing fetched. A board's link names the company in its path, any other in its domain.
 */
export function guessFromLink(postingUrl: string): { company: string; title: string } {
  let url: URL;
  try {
    url = new URL(postingUrl);
  } catch {
    return { company: "Example Company", title: "Software Engineer" };
  }
  const segments = url.pathname.split("/").filter(Boolean);
  const host = url.hostname.replace(/^www\./, "");
  const onBoard = BOARDS.some((board) => host === board || host.endsWith(`.${board}`));
  const labels = host.split(".");
  const name = onBoard ? segments.shift() : labels.at(-2);
  const slug = segments.findLast((segment) => /^[a-z][a-z-]+$/i.test(segment) && segment.includes("-"));
  return { company: titleCase(name ?? "") || "Example Company", title: slug ? titleCase(slug) : "Software Engineer" };
}
