// The application domain (GLOSSARY.md): allowed values, display labels and colours, and the
// derived views (stats, board, upcoming) Home and the landing preview share.
// Allowed values mirror api/app/domain.py and the supabase/migrations check constraints.

import { DATE_TBD } from "@/lib/format";

export const STATUSES = ["active", "closed"] as const;
export type Status = (typeof STATUSES)[number];

/** Outcome (GLOSSARY.md): what a Closed application got. Required when it is Closed, and only then. */
export const OUTCOMES = ["offer", "no_offer"] as const;
export type Outcome = (typeof OUTCOMES)[number];

/** Cause (GLOSSARY.md): why a Closed application closed, optional. */
export const CAUSES = [
  "rejected",
  "position_filled",
  "no_open_position",
  "no_response",
  "withdrawn",
  "accepted",
  "declined_offer",
  "not_the_right_fit",
] as const;
export type Cause = (typeof CAUSES)[number];

/** Source (GLOSSARY.md): how the job seeker came to apply. Every application has one, Applied to the posting unless they say otherwise. */
export const SOURCES = ["posting", "referral", "recruiter", "cold_contact", "other"] as const;
export type Source = (typeof SOURCES)[number];

/** Location: how often the role is in the office (GLOSSARY.md). */
export const LOCATIONS = ["in_office", "remote", "hybrid"] as const;
export type Location = (typeof LOCATIONS)[number];

/** For a Hybrid location: how many days a week in the office. */
export const OFFICE_DAYS = [1, 2, 3, 4] as const;
export type OfficeDays = (typeof OFFICE_DAYS)[number];

/**
 * Interview category (GLOSSARY.md, docs/adr/0007): what an interview assesses. Fixed, so a takeaway
 * for next time can match across applications on it. Listed roughly in the order they happen.
 */
export const INTERVIEW_CATEGORIES = [
  "recruiter",
  "hiring_manager",
  "technical",
  "system_design",
  "project_deep_dive",
  "people_management",
  "project_delivery",
  "collaboration",
  "culture",
  "decision_maker",
] as const;
export type InterviewCategory = (typeof INTERVIEW_CATEGORIES)[number];

/** An interview category named in a URL (`?category=system_design`), or null for anything else. */
export function parseInterviewCategory(value: string | null | undefined): InterviewCategory | null {
  return INTERVIEW_CATEGORIES.find((category) => category === value) ?? null;
}

/** The longest interview title the API stores, in characters. */
export const INTERVIEW_TITLE_MAX_LENGTH = 200;

/** The most interviews an application can have (api/app/domain.py). */
export const INTERVIEWS_PER_APPLICATION_MAX = 50;

/**
 * Participant (GLOSSARY.md): someone from the company the job seeker meets in an interview. A role is
 * required, a name optional; a participant belongs to one application and can be in several of its interviews.
 */
export type Participant = { id: string; role: string; name: string | null };

/**
 * A participant as a form sends them: one already on the application, by `id` (their role and name
 * become these, on every interview they're in), or someone new, without one.
 */
export type ParticipantInput = { id?: string; role: string; name: string | null };

/** The longest role and name the API stores for a participant, and the most an interview can have. */
export const PARTICIPANT_MAX_LENGTHS = { role: 200, name: 200 } as const;
export const PARTICIPANTS_PER_INTERVIEW_MAX = 20;

/** A participant as the interview page lists who's in it: name and role, or the role alone. */
export function participantText({ role, name }: Pick<Participant, "role" | "name">): string {
  return name ? `${name} (${role})` : role;
}

/** A participant as a choice when adding them to another interview. */
export function participantOption({ role, name }: Pick<Participant, "role" | "name">): string {
  return name ? `${name} · ${role}` : role;
}

/** The interview page heading's line of participants; null when there's nobody. */
export function withParticipants(participants: Pick<Participant, "role" | "name">[]): string | null {
  return participants.length > 0 ? `With ${participants.map(participantText).join(", ")}` : null;
}

/** Everyone on an application: each participant once, in the order they first appear by date. */
export function applicationParticipants(app: Pick<Application, "interviews">): Participant[] {
  const seen = new Map<string, Participant>();
  for (const interview of app.interviews) for (const p of interview.participants) if (!seen.has(p.id)) seen.set(p.id, p);
  return [...seen.values()];
}

/** Interview notes (GLOSSARY.md): three optional plain-text fields on an interview, in the order they're written. */
export const INTERVIEW_NOTES_FIELDS = ["what_they_asked", "how_it_went", "takeaway"] as const;
export type InterviewNotesField = (typeof INTERVIEW_NOTES_FIELDS)[number];

/** The longest text each interview notes field stores, in characters; the API and database enforce them too. */
export const INTERVIEW_NOTES_MAX_LENGTHS: Record<InterviewNotesField, number> = {
  what_they_asked: 20_000,
  how_it_went: 20_000,
  takeaway: 500,
};

/** Each interview notes field's name, as GLOSSARY.md and the forms call it. */
export const INTERVIEW_NOTES_LABELS: Record<InterviewNotesField, string> = {
  what_they_asked: "What they asked",
  how_it_went: "How it went",
  takeaway: "Takeaway for next time",
};

/** The longest prep notes the API stores, in characters: the same as interview notes. */
export const INTERVIEW_PREP_NOTES_MAX_LENGTH = 20_000;

/** The longest text each application field stores, in characters; the API and database enforce them too. */
export const APPLICATION_MAX_LENGTHS = {
  company: 200,
  title: 200,
  salary: 100,
  posting_url: 2_048,
  /** The outcome note: what the company said when the application ended. */
  outcome_note: 2_000,
} as const;

export type Interview = {
  id: string;
  application_id: string;
  /** Interview category: what the interview assesses. */
  category: InterviewCategory;
  /** Interview title: the job seeker's own name for it, never blank. */
  title: string;
  /** ISO timestamp; null when the interview is Unscheduled (docs/adr/0009). A Cancelled one keeps its date, or none. */
  at: string | null;
  /** Cancelled (docs/adr/0014): booked and called off. Stored, unlike Scheduled, Unscheduled, and Completed. */
  cancelled: boolean;
  /** Interview notes, what they asked: the questions, one per line; null when there are none. */
  what_they_asked: string | null;
  /** Interview notes, how it went: free text; null when there is none. */
  how_it_went: string | null;
  /** Interview notes, takeaway for next time: one short line; null when there is none. */
  takeaway: string | null;
  /** Prep notes: plain text the job seeker wrote to get ready for this interview; null when there are none. */
  prep_notes: string | null;
  /** Participants: who the job seeker meets, in the order they listed them; empty for one from before Bigfoot recorded them. */
  participants: Participant[];
  /** Derived by the API: the date is in the past and it isn't Cancelled. An Unscheduled interview is never completed. */
  completed: boolean;
  created_at: string;
  updated_at: string;
};

/** A posting the job seeker has applied to (GLOSSARY.md): one role at one company, from applying to its outcome. */
export type Application = {
  id: string;
  company: string;
  title: string;
  posting_url: string | null;
  location: Location | null;
  /** Days a week in the office; only for a Hybrid location, and optional then. */
  office_days: number | null;
  salary: string | null;
  /** ISO date, YYYY-MM-DD */
  applied_on: string;
  source: Source;
  status: Status;
  /** Set exactly when the status is closed. */
  outcome: Outcome | null;
  /** Why it closed: only while Closed, only with the outcome it goes with, and null when the job seeker gave none. */
  cause: Cause | null;
  /**
   * Closed date: ISO date (YYYY-MM-DD) the application was closed, set then and cleared on
   * Reopen; null while Active and for one closed before Bigfoot recorded it.
   */
  closed_on: string | null;
  /** Outcome note: what the company said when it ended; only while Closed, and null when there is none. */
  outcome_note: string | null;
  /** Ordered by date, then Unscheduled interviews in the order added. */
  interviews: Interview[];
  /** Derived by the API: Active with no upcoming interview, Scheduled or Unscheduled, including a new application. */
  is_waiting: boolean;
  /** While waiting: an ISO timestamp (the last completed interview) or an ISO date (applied). */
  waiting_since: string | null;
  /** A sample application Bigfoot created for a job seeker when onboarding still did; stays marked after edits. */
  is_sample: boolean;
  created_at: string;
  updated_at: string;
};

/**
 * A posting (GLOSSARY.md, docs/adr/0012): a role a company advertises that the job seeker has saved to
 * apply to. It has no applied date, status, or interviews; Mark applied turns it into an application
 * with the same id.
 */
export type Posting = Pick<
  Application,
  "id" | "company" | "title" | "posting_url" | "location" | "office_days" | "salary" | "is_sample" | "updated_at"
> & {
  /** When the job seeker saved it. */
  created_at: string;
  /** Never applied to or ended, so an application is never mistaken for one. */
  status?: never;
  applied_on?: never;
};

/** Whether this is a posting rather than an application: only an application has a status. */
export function isPosting(item: Application | Posting): item is Posting {
  return !("status" in item);
}

/** The fields a posting is saved and edited with: an application's, without applying or ending it. */
export type PostingFields = Pick<ApplicationFields, "company" | "title" | "posting_url" | "location" | "office_days" | "salary">;

/** Fields the job seeker can edit on the application itself; interviews have their own API. */
export type ApplicationFields = Omit<
  Application,
  "id" | "interviews" | "is_waiting" | "waiting_since" | "is_sample" | "created_at" | "updated_at"
>;

/**
 * A new application from Add application's company and title, applied on the job seeker's today,
 * which the server doesn't know.
 */
export type NewApplication = Pick<ApplicationFields, "company" | "title" | "applied_on"> & Partial<Pick<ApplicationFields, "source">>;

/** A new posting from Add application's Save posting: just its company and title. */
export type NewPosting = Pick<PostingFields, "company" | "title">;

/**
 * What became of one interview, as the Close dialog answers it (GLOSSARY.md, Close dialog): the
 * date it took place, the date it already has (still on), or Cancelled, which keeps its date.
 */
export type InterviewAnswer = { id: string; at: string; cancelled?: never } | { id: string; cancelled: true; at?: never };

/** A change to an application: its fields, and when closing it, the Close dialog's answers. */
export type ApplicationChanges = Partial<ApplicationFields> & { interviews?: InterviewAnswer[] };

/**
 * What a form sends: `at` is null while no date and time has been given. Validation refuses that
 * unless `noDate` is set: the job seeker chose Date TBD, so null is sent.
 */
export type InterviewFields = Pick<Interview, "category" | "title" | "cancelled" | InterviewNotesField | "prep_notes"> & {
  at: string | null;
  /** Date TBD was chosen: `at` is sent as null. */
  noDate?: boolean;
  participants: ParticipantInput[];
};

/** Whether an interview has interview notes: any of the three fields has text. */
export function hasInterviewNotes(interview: Pick<Interview, InterviewNotesField>): boolean {
  return INTERVIEW_NOTES_FIELDS.some((field) => Boolean(interview[field]?.trim()));
}

/** What they asked, as its questions: one per line, trimmed, blank lines dropped. */
export function questions(whatTheyAsked: string | null): string[] {
  return (whatTheyAsked ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

type Option = { label: string };

export const STATUS_OPTIONS: Record<Status, Option> = {
  active: { label: "Active" },
  closed: { label: "Closed" },
};

export const SOURCE_OPTIONS: Record<Source, Option> = {
  posting: { label: "Applied to the posting" },
  referral: { label: "Referral" },
  recruiter: { label: "A recruiter reached out" },
  cold_contact: { label: "Cold contact" },
  other: { label: "Other" },
};

export const LOCATION_OPTIONS: Record<Location, Option> = {
  in_office: { label: "In-office" },
  remote: { label: "Remote" },
  hybrid: { label: "Hybrid" },
};

/** The posting link's host name without www., or null when there is no link or it isn't a URL. */
export function postingHost(url: string | null): string | null {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}

export function locationText({ location, office_days }: Pick<Application, "location" | "office_days">) {
  if (!location) return null;
  const label = LOCATION_OPTIONS[location].label;
  return location === "hybrid" && office_days ? `${label} - ${office_days}x a week` : label;
}

export const OUTCOME_OPTIONS: Record<Outcome, Option> = {
  offer: { label: "Offer" },
  no_offer: { label: "No offer" },
};

export const CAUSE_OPTIONS: Record<Cause, Option> = {
  rejected: { label: "Rejected" },
  position_filled: { label: "Position filled" },
  no_open_position: { label: "No open position" },
  no_response: { label: "No response" },
  withdrawn: { label: "Withdrawn" },
  accepted: { label: "Accepted" },
  declined_offer: { label: "Declined offer" },
  not_the_right_fit: { label: "Not the right fit" },
};

/** The causes grouped by who ended it, as the Close dialog lists them. */
export const CAUSE_GROUPS: readonly { label: string; causes: readonly Cause[] }[] = [
  { label: "They ended it", causes: ["rejected", "position_filled", "no_open_position", "no_response"] },
  { label: "You ended it", causes: ["withdrawn", "accepted", "declined_offer"] },
  { label: "Mutual", causes: ["not_the_right_fit"] },
];

const OFFER_CAUSES: ReadonlySet<Cause> = new Set(["accepted", "declined_offer"]);

/** The outcome a cause goes with: Accepted and Declined offer with an Offer, the rest with No offer. */
export function causeOutcome(cause: Cause): Outcome {
  return OFFER_CAUSES.has(cause) ? "offer" : "no_offer";
}

/** How a Closed application ended, in a word: its cause when it has one, else its outcome. */
export function closedLabel(app: Pick<Application, "outcome" | "cause">): string | null {
  if (app.cause) return CAUSE_OPTIONS[app.cause].label;
  return app.outcome ? OUTCOME_OPTIONS[app.outcome].label : null;
}

export const INTERVIEW_CATEGORY_OPTIONS: Record<InterviewCategory, Option> = {
  recruiter: { label: "Recruiter" },
  hiring_manager: { label: "Hiring manager" },
  technical: { label: "Technical" },
  system_design: { label: "System design" },
  project_deep_dive: { label: "Project deep-dive" },
  people_management: { label: "People management" },
  project_delivery: { label: "Project delivery" },
  collaboration: { label: "Collaboration" },
  culture: { label: "Culture" },
  decision_maker: { label: "Decision maker" },
};

/** Each interview category in plain words on a journey's next interview, for a viewer who doesn't know hiring jargon. */
export const INTERVIEW_CATEGORY_EXPLAINED: Record<InterviewCategory, string> = {
  recruiter: "a first conversation with the company’s recruiter, about the role and whether it’s a fit.",
  hiring_manager: "a conversation with the person this role reports to, about the work and how the team runs.",
  technical: "a hands-on session solving technical problems, often by writing code.",
  system_design: "designing a software system out loud, talking through the trade-offs.",
  project_deep_dive: "a close look at one past project: the decisions, the problems, and the results.",
  people_management: "questions about leading people: hiring, feedback, growth, and hard conversations.",
  project_delivery: "questions about getting projects done: planning, priorities, and surprises along the way.",
  collaboration: "questions about working with other people and teams, disagreements included.",
  culture: "a conversation about values and how the team works together.",
  decision_maker: "a conversation with a senior leader, often the one who makes the final call.",
};

/** An interview category's name, which is also where a new interview's title starts. */
export function categoryLabel(category: InterviewCategory): string {
  return INTERVIEW_CATEGORY_OPTIONS[category].label;
}

/**
 * The title follows the category while it is blank or still the category's name, in any case, since
 * older titles are title-cased; once the job seeker edits it, it stays as they wrote it.
 */
export function titleForCategory(title: string, from: InterviewCategory, to: InterviewCategory): string {
  return title.trim() === "" || title.toLowerCase() === categoryLabel(from).toLowerCase() ? categoryLabel(to) : title;
}

export function isClosed(app: Application) {
  return app.status === "closed";
}

/** Unscheduled (GLOSSARY.md, docs/adr/0009): an upcoming interview with no date and time yet. */
export function isUnscheduled(interview: Pick<Interview, "at" | "cancelled">): boolean {
  return interview.at === null && !interview.cancelled;
}

/** What a Cancelled interview reads as (GLOSSARY.md, Cancelled). */
export const CANCELLED = "Cancelled";

/** What the Cancelled switch or checkbox says under it, where an interview is added or edited. */
export const CANCELLED_HINT = "Booked, then called off. It keeps its date and counts as a round you reached.";

/** An interview known to have a date: a Scheduled one. */
export type ScheduledInterview = Interview & { at: string };

/** Whether an interview is Scheduled: it has a date and time, and isn't Cancelled. */
export function isScheduled(interview: Interview): interview is ScheduledInterview {
  return interview.at !== null && !interview.cancelled;
}

/**
 * The order the API sends interviews in (`at` with nulls last, `created_at`, `id`,
 * api/app/queries.py): by date, then Unscheduled interviews in the order they were added.
 */
export function byInterviewOrder(a: Pick<Interview, "at" | "created_at" | "id">, b: Pick<Interview, "at" | "created_at" | "id">): number {
  return (
    Number(a.at === null) - Number(b.at === null) ||
    (a.at !== null && b.at !== null ? Date.parse(a.at) - Date.parse(b.at) : 0) ||
    Date.parse(a.created_at) - Date.parse(b.created_at) ||
    a.id.localeCompare(b.id)
  );
}

/** Interviews still ahead, soonest first, then Unscheduled ones in the order added. Cancelled ones never are. */
export function upcomingInterviews(app: Pick<Application, "interviews">): Interview[] {
  return app.interviews.filter((i) => !i.completed && !i.cancelled).toSorted(byInterviewOrder);
}

/** The soonest interview still ahead, or the first Unscheduled one when none is Scheduled. */
export function nextInterview(app: Pick<Application, "interviews">): Interview | null {
  return upcomingInterviews(app)[0] ?? null;
}

/**
 * The interviews the Close dialog asks about, when an Active application is closed:
 * its Unscheduled ones, and its Scheduled ones dated after `now`, in Round order. Empty for
 * a Closed application, whose outcome can change without asking again.
 */
export function interviewsToAsk(app: Pick<Application, "interviews" | "status">, now: Date): Interview[] {
  if (app.status === "closed") return [];
  return app.interviews.filter((i) => !i.cancelled && (i.at === null || Date.parse(i.at) > now.getTime())).toSorted(byInterviewOrder);
}

/** The soonest Scheduled interview still ahead, if any. */
export function nextScheduledInterview(app: Pick<Application, "interviews">): ScheduledInterview | null {
  return upcomingInterviews(app).find(isScheduled) ?? null;
}

/**
 * Round number (GLOSSARY.md, docs/adr/0007, docs/adr/0009), never stored, so deleting an interview
 * renumbers the later ones. The API's order is applied again so the number doesn't depend on the
 * list arriving sorted; 0 when the interview isn't the application's.
 */
export function roundNumber(app: Pick<Application, "interviews">, interview: Pick<Interview, "id">): number {
  return app.interviews.toSorted(byInterviewOrder).findIndex((i) => i.id === interview.id) + 1;
}

/**
 * An application's interviews from the latest Round to Round 1, so Unscheduled ones come first: the
 * order its interview pages are prefetched in.
 */
export function interviewsLatestFirst(app: Pick<Application, "interviews">): Interview[] {
  return app.interviews.toSorted(byInterviewOrder).toReversed();
}

/** An interview's title with its round number before it. */
export function roundTitle(round: number, title: string): string {
  return `Round ${round} · ${title}`;
}

/** The latest completed interview. */
export function lastCompletedInterview(app: Application): Interview | null {
  return app.interviews.findLast((i) => i.completed) ?? null;
}

/** Home's counts: Active applications, Offers, upcoming interviews, and applications waiting to hear back. */
export function getStats(apps: Application[]) {
  const open = apps.filter((a) => !isClosed(a));
  return {
    active: open.length,
    offers: apps.filter((a) => isClosed(a) && a.outcome === "offer").length,
    upcoming: getUpcoming(apps).length,
    waiting: open.filter((a) => a.is_waiting).length,
  };
}

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * One count in a page's summary line: the applications page's (applicationsSummary), where `offers`
 * shows in the success colour, or the interviews page's (interviewsSummary).
 */
export type SummaryCount = { id: "active" | "ghosted" | "offers" | "closed" | "coming-up" | "date-tbd" | "completed"; text: string };

/** Home's Next up: the soonest Scheduled upcoming interview of an Active application, if any. */
export function nextUp(apps: Application[]): DatedInterview | null {
  return getUpcoming(apps)[0] ?? null;
}

/** An interview with its application; `I` narrows it, such as to a Scheduled one. */
export type DatedInterview<I extends Interview = ScheduledInterview> = { application: Application; interview: I };

function dated<I extends Interview>(application: Application, interviews: I[]): DatedInterview<I>[] {
  return interviews.map((interview) => ({ application, interview }));
}

const byDate = (a: DatedInterview, b: DatedInterview) => a.interview.at.localeCompare(b.interview.at);

/** Scheduled upcoming interviews of open applications, soonest first. Unscheduled ones are getUnscheduled's. */
export function getUpcoming(apps: Application[]): DatedInterview[] {
  return apps
    .filter((a) => !isClosed(a))
    .flatMap((a) => dated(a, upcomingInterviews(a).filter(isScheduled)))
    .toSorted(byDate);
}

/**
 * Unscheduled interviews of open applications, for Home's Unscheduled group and its count, in the
 * order of the applications, then each one's order added.
 */
export function getUnscheduled(apps: Application[]): DatedInterview<Interview>[] {
  return apps.filter((a) => !isClosed(a)).flatMap((a) => dated(a, upcomingInterviews(a).filter(isUnscheduled)));
}

/**
 * The interviews calendar's interviews, by date: every Scheduled one of open applications, and the
 * completed ones of Closed applications. A Closed application's interviews still to come never
 * happen, an Unscheduled interview has no day to show on, and a Cancelled one never took place.
 */
export function getCalendarInterviews(apps: Application[]): DatedInterview[] {
  return apps
    .flatMap((a) => dated(a, (isClosed(a) ? a.interviews.filter((i) => i.completed) : a.interviews).filter(isScheduled)))
    .toSorted(byDate);
}

/**
 * The interviews page's Completed list: every Completed interview, of Active and Closed
 * applications alike, newest first. Unscheduled and Cancelled interviews are never Completed.
 */
export function getCompleted(apps: Application[]): DatedInterview[] {
  return apps
    .flatMap((a) => dated(a, a.interviews.filter((i) => i.completed).filter(isScheduled)))
    .toSorted(byDate)
    .toReversed();
}

/** The interviews page's summary line, the counts that aren't zero: "4 coming up · 2 Date TBD · 9 completed". */
export function interviewsSummary(apps: Application[]): SummaryCount[] {
  const counts: [SummaryCount["id"], number, string][] = [
    ["coming-up", getUpcoming(apps).length, "coming up"],
    ["date-tbd", getUnscheduled(apps).length, DATE_TBD],
    ["completed", getCompleted(apps).length, "completed"],
  ];
  return counts.filter(([, n]) => n > 0).map(([id, n, text]) => ({ id, text: `${n} ${text}` }));
}

export type ApplicationGroup = {
  id: "scheduled" | "unscheduled" | "waiting" | "applied" | "ghosted" | "offer" | "closed";
  label: string;
  applications: Application[];
};

/**
 * Whether an Applied application is Ghosted (GLOSSARY.md). It needs every application and the viewer's
 * day (reports.ts's ghostedIn), so the list's functions take it; without one, none is.
 */
export type Ghosted = (app: Application) => boolean;

const NEVER_GHOSTED: Ghosted = () => false;

/** Closed applications that ended without an Offer: the applications list's optional Closed group. */
export function closedWithoutOffer(apps: Application[]): Application[] {
  return apps.filter((a) => isClosed(a) && a.outcome !== "offer");
}

/** The progress of an Active application whose upcoming interviews are all Unscheduled. */
export const UNSCHEDULED_PROGRESS_LABEL = "Next round · date TBD";

/**
 * Of an Active application with nothing ahead: Waiting once it has had a Completed interview,
 * Applied before any. Null for one with an interview ahead, or a Closed one.
 */
export function waitGroup(app: { is_waiting: boolean; interviews: readonly { completed: boolean }[] }): "waiting" | "applied" | null {
  if (!app.is_waiting) return null;
  return app.interviews.some((i) => i.completed) ? "waiting" : "applied";
}

/** The groups whose progress pill counts days: since applying, or since the last Completed interview. */
export type WaitGroup = "waiting" | "applied" | "ghosted";

/**
 * The progress pill of an Applied, Ghosted, or Waiting application, with its days since applying or
 * since its last Completed interview. Only Applied says today on its first day.
 */
export function waitLabel(group: WaitGroup, days: number | null): string {
  const label = PROGRESS_LABELS[group];
  if (days === null) return label;
  if (days <= 0 && group === "applied") return `${label} · today`;
  return `${label} · ${Math.max(0, days)} ${days === 1 ? "day" : "days"}`;
}

/** The applications list's groups, furthest along first; only the groups `shown` are kept, and empty ones are left out. */
export function getApplicationGroups(
  apps: Application[],
  { shown = "all", ghosted = NEVER_GHOSTED }: { shown?: ProgressFilter; ghosted?: Ghosted } = {},
): ApplicationGroup[] {
  const open = apps.filter((a) => !isClosed(a));
  const applied = open.filter((a) => waitGroup(a) === "applied");
  const groups: ApplicationGroup[] = [
    { id: "scheduled", label: "Interview scheduled", applications: open.filter((a) => nextScheduledInterview(a)) },
    {
      id: "unscheduled",
      label: UNSCHEDULED_PROGRESS_LABEL,
      applications: open.filter((a) => !a.is_waiting && !nextScheduledInterview(a)),
    },
    { id: "waiting", label: "Waiting", applications: open.filter((a) => waitGroup(a) === "waiting") },
    { id: "applied", label: "Applied", applications: applied.filter((a) => !ghosted(a)) },
    { id: "ghosted", label: "Ghosted", applications: applied.filter(ghosted) },
    { id: "offer", label: "Offer", applications: apps.filter((a) => isClosed(a) && a.outcome === "offer") },
    { id: "closed", label: "Closed", applications: closedWithoutOffer(apps) },
  ];
  return groups.filter((g) => g.applications.length > 0 && shows(shown, g.id));
}

/**
 * What the applications list shows: All (Active applications and Offers, the
 * default) or one progress value, Closed included. In the URL as `?progress=waiting`.
 */
export type ProgressFilter = "all" | ApplicationGroup["id"];

/** The progress values, in order of progress: the filter's choices after All. */
export const PROGRESS_VALUES = [
  "scheduled",
  "unscheduled",
  "waiting",
  "applied",
  "ghosted",
  "offer",
  "closed",
] as const satisfies readonly ApplicationGroup["id"][];

/** A progress value named in the URL, or All for anything else. */
export function parseProgressFilter(value: string | null | undefined): ProgressFilter {
  return PROGRESS_VALUES.find((progress) => progress === value) ?? "all";
}

function shows(shown: ProgressFilter, group: ApplicationGroup["id"]): boolean {
  if (shown === "all") return group !== "closed";
  return group === shown;
}

/**
 * How many applications each choice of the progress filter shows: All, then each progress value.
 * Applications in no group (Active, not Applied or Waiting, nothing ahead) count for none.
 */
export function progressCounts(apps: Application[], ghosted: Ghosted = NEVER_GHOSTED): Record<ProgressFilter, number> {
  const counts: Record<ProgressFilter, number> = {
    all: 0,
    scheduled: 0,
    unscheduled: 0,
    waiting: 0,
    applied: 0,
    ghosted: 0,
    offer: 0,
    closed: 0,
  };
  for (const app of apps) {
    const group = groupOf(app, ghosted);
    if (group === null) continue;
    counts[group] += 1;
    if (shows("all", group)) counts.all += 1;
  }
  return counts;
}

/**
 * The line under the applications page's heading: "12 Active · 7 ghosted · 1 Offer · 4 Closed", the
 * counts that aren't zero. Ghosted ones are Active too; Closed counts the Closed applications that aren't Offers.
 */
export function applicationsSummary(apps: Application[], ghosted: Ghosted = NEVER_GHOSTED): SummaryCount[] {
  const offers = apps.filter((a) => isClosed(a) && a.outcome === "offer").length;
  const counts: [SummaryCount["id"], number, string, string][] = [
    ["active", apps.filter((a) => !isClosed(a)).length, "Active", "Active"],
    ["ghosted", apps.filter((a) => groupOf(a, ghosted) === "ghosted").length, "ghosted", "ghosted"],
    ["offers", offers, "Offer", "Offers"],
    ["closed", closedWithoutOffer(apps).length, "Closed", "Closed"],
  ];
  return counts.filter(([, n]) => n > 0).map(([id, n, one, many]) => ({ id, text: count(n, one, many) }));
}

/**
 * The orders the applications list can be sorted in, one per column. Progress,
 * the default, puts the applications furthest along first.
 */
export const APPLICATION_SORTS = ["progress", "application", "next", "location"] as const;
export type ApplicationSort = (typeof APPLICATION_SORTS)[number];

export const APPLICATION_SORT_LABELS: Record<ApplicationSort, string> = {
  progress: "Progress",
  application: "Application",
  next: "Next",
  location: "Location",
};

/** A sort named in the URL, or progress for anything else. */
export function parseApplicationSort(value: string | null | undefined): ApplicationSort {
  return APPLICATION_SORTS.find((sort) => sort === value) ?? "progress";
}

/** One row of the applications list: an application and the group its progress shows. */
export type ApplicationListRow = { application: Application; group: Pick<ApplicationGroup, "id" | "label"> };

/** Each progress value's name, as its group, the filter and the empty state say it. */
export const PROGRESS_LABELS: Record<ApplicationGroup["id"], string> = {
  scheduled: "Interview scheduled",
  unscheduled: UNSCHEDULED_PROGRESS_LABEL,
  waiting: "Waiting",
  applied: "Applied",
  ghosted: "Ghosted",
  offer: "Offer",
  closed: "Closed",
};

/** The group an application is in, as getApplicationGroups places it; null for one in none. */
function groupOf(app: Application, ghosted: Ghosted): ApplicationGroup["id"] | null {
  if (isClosed(app)) return app.outcome === "offer" ? "offer" : "closed";
  const waiting = waitGroup(app);
  if (waiting === "applied" && ghosted(app)) return "ghosted";
  if (waiting) return waiting;
  if (nextScheduledInterview(app)) return "scheduled";
  return nextInterview(app) ? "unscheduled" : null;
}

// A fixed locale, so the server and the browser sort alike; "base" ignores case and accents.
const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

type Compare = (a: Application, b: Application) => number;

function byText(text: (app: Application) => string): Compare {
  return (a, b) => collator.compare(text(a), text(b));
}

/** Earliest first; applications with no time go last. */
function byTime(time: (app: Application) => number | null): Compare {
  return (a, b) => (time(a) ?? Infinity) - (time(b) ?? Infinity);
}

/** The soonest Scheduled interview's time; an Unscheduled one has none. */
function nextAt(app: Application): number | null {
  const next = nextScheduledInterview(app);
  return next ? Date.parse(next.at) : null;
}

function waitingSince(app: Application): number | null {
  return app.waiting_since ? parseDay(app.waiting_since).getTime() : null;
}

/** The applied date's time, to put the newest Applied application first. */
function appliedAt(app: Application): number {
  return parseDay(app.applied_on).getTime();
}

function nextRound(app: Application): number {
  const next = nextInterview(app);
  return next ? roundNumber(app, next) : 0;
}

function completedCount(app: Application): number {
  return app.interviews.filter((i) => i.completed).length;
}

/** Each rule in turn, until one tells the two apart. */
function inTurn(...rules: Compare[]): Compare {
  return (a, b) => {
    for (const rule of rules) {
      const order = rule(a, b);
      if (order !== 0) return order;
    }
    return 0;
  };
}

function byGroup(order: ApplicationGroup["id"][], group: (app: Application) => ApplicationGroup["id"] | null): Compare {
  return (a, b) => order.indexOf(group(a)!) - order.indexOf(group(b)!);
}

const byCompany = inTurn(
  byText((a) => a.company),
  byText((a) => a.title),
);

/** The order `sort` puts applications in, given which are Ghosted. */
function compare(sort: ApplicationSort, ghosted: Ghosted): Compare {
  const group = (app: Application) => groupOf(app, ghosted);
  /** Within the same group: the rule only applies between two applications of `id`. */
  const within =
    (id: ApplicationGroup["id"], rule: Compare): Compare =>
    (a, b) =>
      group(a) === id && group(b) === id ? rule(a, b) : 0;
  return {
    // Furthest along first: Offers, then the highest Round booked, then the highest Round awaiting
    // a date, then the most interviews behind a Waiting one, then the newest Applied one, then the
    // Ghosted ones, longest wait first.
    progress: inTurn(
      byGroup(["offer", "scheduled", "unscheduled", "waiting", "applied", "ghosted", "closed"], group),
      within("scheduled", (a, b) => nextRound(b) - nextRound(a)),
      within("scheduled", byTime(nextAt)),
      within("unscheduled", (a, b) => nextRound(b) - nextRound(a)),
      within("waiting", (a, b) => completedCount(b) - completedCount(a)),
      within("waiting", byTime(waitingSince)),
      within("applied", (a, b) => appliedAt(b) - appliedAt(a)),
      within("ghosted", (a, b) => appliedAt(a) - appliedAt(b)),
      byCompany,
    ),
    application: byCompany,
    // Soonest interview first, then those whose next date is TBD, then the longest wait, then the
    // Applied ones, then the Ghosted ones, then Offers.
    next: inTurn(
      byGroup(["scheduled", "unscheduled", "waiting", "applied", "ghosted", "offer", "closed"], group),
      within("scheduled", byTime(nextAt)),
      within("waiting", byTime(waitingSince)),
      byCompany,
    ),
    location: inTurn(
      (a, b) => Number(!a.location) - Number(!b.location),
      byText((a) => locationText(a) ?? ""),
      byCompany,
    ),
  }[sort];
}

/**
 * The applications list's rows in `sort` order, those `shown`: by default In
 * progress applications and Offers, all in the one order. Progress puts Offers first; Progress
 * and Next put the Closed ones last, as they have no interview ahead; ties fall back to company order.
 */
export function sortApplications(
  apps: Application[],
  { sort = "progress", shown = "all", ghosted = NEVER_GHOSTED }: { sort?: ApplicationSort; shown?: ProgressFilter; ghosted?: Ghosted } = {},
): ApplicationListRow[] {
  return apps
    .filter((app) => {
      const group = groupOf(app, ghosted);
      return group !== null && shows(shown, group);
    })
    .toSorted(compare(sort, ghosted))
    .map((application) => {
      const id = groupOf(application, ghosted)!;
      return { application, group: { id, label: PROGRESS_LABELS[id] } };
    });
}

/**
 * One tag for a job seeker's postings, applications, and interviews, since Mark applied moves a
 * posting into the applications. Every Server Action that changes any of them, signing out, and
 * deleting the account expire it.
 */
export function applicationsTag(jobSeekerId: string) {
  return `applications:${jobSeekerId}`;
}

/**
 * The application page's interviews: the next one, the others still ahead, the completed
 * ones, newest first, and the Cancelled ones, in Round order.
 */
export type InterviewSections = { next: Interview | null; later: Interview[]; completed: Interview[]; cancelled: Interview[] };

export function interviewSections(app: Application): InterviewSections {
  const [next = null, ...later] = upcomingInterviews(app);
  return {
    next,
    later,
    completed: app.interviews.filter((i) => i.completed).toReversed(),
    cancelled: app.interviews.filter((i) => i.cancelled).toSorted(byInterviewOrder),
  };
}

/** The paragraphs of some notes: runs of text split by blank lines, trimmed. */
export function paragraphs(notes: string | null): string[] {
  return (notes ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * A takeaway for next time shown on an upcoming interview's prep, or, read the other way,
 * an upcoming interview a completed one's takeaway shows on. `rule` says which rule linked them:
 * `same_application`, or `same_category`, the same interview category at another application.
 */
export type PrepTakeaway = {
  rule: "same_application" | "same_category";
  application: Pick<Application, "id" | "company">;
  interview: Interview;
  /** The interview's round number in its application, for the line naming where the takeaway shows. */
  round: number;
};

/** What an upcoming interview's prep looks back at: the takeaways that apply, and They asked last time. */
export type PrepLookBack = {
  takeaways: PrepTakeaway[];
  /** What they asked at the same application's latest completed interview, when it has questions. */
  theyAsked: { from: Interview; questions: string[] } | null;
};

/**
 * Whether an interview can be a source of takeaways: it is over, completed or Cancelled. A
 * lesson written for an interview that never took place still carries over.
 */
export function isOver(interview: Pick<Interview, "completed" | "cancelled">): boolean {
  return interview.completed || interview.cancelled;
}

/** What counts as having a takeaway to show: one over (isOver) with a takeaway for next time. */
type Counts = (candidate: DatedInterview<Interview>) => boolean;

const hasTakeaway: Counts = ({ interview }) => isOver(interview) && Boolean(interview.takeaway?.trim());

const DAY_MS = 86_400_000;

/**
 * When a source of takeaways counts as from, to find the latest one. A Cancelled interview with no
 * date takes the end of its application's closed date, or, without one, its last dated interview or
 * the day it was applied for.
 */
function overAt({ application, interview }: DatedInterview<Interview>): number {
  if (interview.at !== null) return Date.parse(interview.at);
  if (application.closed_on) return parseDay(application.closed_on).getTime() + DAY_MS - 1;
  const dates = application.interviews.flatMap((i) => (i.at === null ? [] : [Date.parse(i.at)]));
  return Math.max(parseDay(application.applied_on).getTime(), ...dates);
}

/** The latest of some interviews that pass `counts`, if any; on a tie, the one with the later Round. */
function latest(candidates: DatedInterview<Interview>[], counts: Counts): DatedInterview<Interview> | null {
  return candidates
    .filter(counts)
    .reduce<DatedInterview<Interview> | null>(
      (found, candidate) => (found === null || overAt(candidate) >= overAt(found) ? candidate : found),
      null,
    );
}

/** What each rule found, in order, as PrepTakeaways carrying only the application's id and company. */
function linked(
  own: DatedInterview<Interview> | null | undefined,
  elsewhere: DatedInterview<Interview> | null | undefined,
): PrepTakeaway[] {
  const rules = [
    { rule: "same_application" as const, match: own },
    { rule: "same_category" as const, match: elsewhere },
  ];
  return rules.flatMap(({ rule, match }) =>
    match
      ? [
          {
            rule,
            application: { id: match.application.id, company: match.application.company },
            interview: match.interview,
            round: roundNumber(match.application, match.interview),
          },
        ]
      : [],
  );
}

/** prepTakeaways, with what counts as having a takeaway given, so takeawayShowsOn can ask "if it had one". */
function findTakeaways(apps: Application[], app: Application, interview: Interview, counts: Counts): PrepTakeaway[] {
  const own = latest(dated(app, app.interviews.toSorted(byInterviewOrder)), counts);
  const elsewhere = latest(
    apps
      .filter((a) => a.id !== app.id)
      .flatMap((a) =>
        dated(
          a,
          a.interviews.filter((i) => i.category === interview.category),
        ),
      ),
    counts,
  );
  return linked(own, elsewhere);
}

/**
 * At most two: the same application's latest, then the latest of the same category at another
 * application, Closed ones included, since a lesson from a rejected application is still a lesson.
 * The second rule looks only at other applications, so each takeaway shows once.
 */
export function prepTakeaways(apps: Application[], app: Application, interview: Interview): PrepTakeaway[] {
  return findTakeaways(apps, app, interview, hasTakeaway);
}

/** An upcoming interview's look-back: its takeaways (prepTakeaways) and They asked last time. */
export function prepLookBack(apps: Application[], app: Application, interview: Interview): PrepLookBack {
  const from = lastCompletedInterview(app);
  const asked = questions(from?.what_they_asked ?? null);
  return {
    takeaways: prepTakeaways(apps, app, interview),
    theyAsked: from && asked.length > 0 ? { from, questions: asked } : null,
  };
}

/**
 * prepTakeaways read the other way, as if the interview has a takeaway: the upcoming interviews
 * whose prep would show it. Empty for an upcoming interview, and when a later takeaway shows instead.
 */
export function takeawayShowsOn(apps: Application[], app: Application, interview: Interview): PrepTakeaway[] {
  if (!isOver(interview)) return [];
  const counts: Counts = (candidate) => candidate.interview.id === interview.id || hasTakeaway(candidate);
  const showsOn = (target: DatedInterview<Interview>, rule: PrepTakeaway["rule"]) =>
    findTakeaways(apps, target.application, target.interview, counts).some((t) => t.rule === rule && t.interview.id === interview.id);
  const own = dated(app, upcomingInterviews(app)).find((target) => showsOn(target, "same_application"));
  const elsewhere = [...getUpcoming(apps), ...getUnscheduled(apps)].find(
    (target) => target.application.id !== app.id && target.interview.category === interview.category && showsOn(target, "same_category"),
  );
  return linked(own, elsewhere);
}

/** The Takeaways for next time of an application's interviews, newest interview first: what a Closed one's outcome card lists. */
export function takeaways(app: Application): { from: Interview; text: string }[] {
  return app.interviews
    .filter((i) => i.takeaway?.trim())
    .map((from) => ({ from, text: (from.takeaway ?? "").trim() }))
    .toReversed();
}

/** How a Closed application got there, for its outcome card: completed interviews, and days if it has a closed date. */
export function outcomeSummary(app: Pick<Application, "interviews" | "applied_on" | "closed_on">): string {
  const completed = app.interviews.filter((i) => i.completed).length;
  const after = completed === 0 ? "Before any interview" : `After ${count(completed, "interview", "interviews")}`;
  if (!app.closed_on) return `${after}.`;
  const days = calendarDaysBetween(parseDay(app.applied_on), parseDay(app.closed_on));
  return days === 0 ? `${after}, on the day you applied.` : `${after}, ${count(days, "day", "days")} from applying.`;
}

/** Whole calendar days from `from` to `to`, in the viewer's time zone: 0 on the same day, negative before it. */
export function calendarDaysBetween(from: Date, to: Date): number {
  const start = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const end = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((end - start) / 86_400_000);
}

/** A date-only value (YYYY-MM-DD) as that calendar day at local midnight, not UTC midnight; a timestamp as itself. */
export function parseDay(value: string): Date {
  return value.length === 10 ? new Date(`${value}T00:00`) : new Date(value);
}

export type Progress = { id: ApplicationGroup["id"]; label: string };

/**
 * Where an application stands, as the applications list groups it; a Closed one's label carries its
 * outcome. `ghosted` says whether an Applied one is Ghosted.
 */
export function applicationProgress(app: Application, ghosted = false): Progress {
  if (isClosed(app)) {
    if (app.outcome === "offer") return { id: "offer", label: "Offer" };
    const label = closedLabel(app);
    return { id: "closed", label: label ? `Closed · ${label}` : "Closed" };
  }
  if (nextScheduledInterview(app)) return { id: "scheduled", label: "Interview scheduled" };
  if (nextInterview(app)) return { id: "unscheduled", label: UNSCHEDULED_PROGRESS_LABEL };
  const waiting = app.interviews.some((i) => i.completed) ? "waiting" : ghosted ? "ghosted" : "applied";
  return { id: waiting, label: PROGRESS_LABELS[waiting] };
}
