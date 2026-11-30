// The application domain (GLOSSARY.md): allowed values, display labels and colours, and the
// derived views (stats, board, upcoming) Home and the landing preview share.
// Allowed values mirror api/app/domain.py and the supabase/migrations check constraints.

import { DATE_TBD } from "@/lib/format";

export const STATUSES = ["shortlisted", "in_progress", "done"] as const;
export type Status = (typeof STATUSES)[number];
/** The statuses of an application the job seeker has applied to: Shortlisted is before applying (BIG-285). */
export type AppliedStatus = Exclude<Status, "shortlisted">;

/** Required when an application is Done, and only then. */
export const OUTCOMES = ["offer", "rejected", "position_filled", "withdrawn", "no_open_position", "not_the_right_fit"] as const;
export type Outcome = (typeof OUTCOMES)[number];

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

/** "Dana Lee (Recruiter)", or just "Recruiter" without a name: how the interview page lists who's in it. */
export function participantText({ role, name }: Pick<Participant, "role" | "name">): string {
  return name ? `${name} (${role})` : role;
}

/** "Dana Lee · Recruiter", or "Recruiter": a participant as a choice when adding them to another interview. */
export function participantOption({ role, name }: Pick<Participant, "role" | "name">): string {
  return name ? `${name} · ${role}` : role;
}

/** "With Dana Lee (Recruiter), Sam (EM)": the interview page heading's line; null when there's nobody. */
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
  /**
   * ISO timestamp; null when the interview is Unscheduled ("Date TBD", docs/adr/0009), or Abandoned
   * once its application is Done ("Didn't happen").
   */
  at: string | null;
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
  /** Derived by the API: the date is in the past. An interview with no date, Unscheduled or Abandoned, is never completed. */
  completed: boolean;
  created_at: string;
  updated_at: string;
};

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
  status: AppliedStatus;
  /** Set exactly when the status is done. */
  outcome: Outcome | null;
  /**
   * Done date: ISO date (YYYY-MM-DD) the application was marked Done, set then and cleared on
   * Reopen; null while In progress and for one marked Done before Bigfoot recorded it.
   */
  done_on: string | null;
  /** Outcome note: what the company said when it ended; only while Done, and null when there is none. */
  outcome_note: string | null;
  /** Ordered by date, then Unscheduled interviews in the order added. */
  interviews: Interview[];
  /** Derived by the API: In progress with no upcoming interview, Scheduled or Unscheduled, including a new application. */
  is_waiting: boolean;
  /** While waiting: an ISO timestamp (the last completed interview) or an ISO date (applied). */
  waiting_since: string | null;
  /** A sample application Bigfoot created for a new job seeker; stays marked after edits. */
  is_sample: boolean;
  created_at: string;
  updated_at: string;
};

/**
 * A Shortlisted application (GLOSSARY.md, status; BIG-285): a role the job seeker means to apply to.
 * It has no applied date, outcome, or interviews, and no progress, so the progress helpers here
 * never take one: `getApplications` leaves it out and `getShortlist` reads it (src/lib/api.ts).
 */
export type ShortlistedApplication = Omit<
  Application,
  "applied_on" | "status" | "outcome" | "done_on" | "outcome_note" | "interviews" | "is_waiting" | "waiting_since"
> & {
  applied_on: null;
  status: "shortlisted";
  outcome: null;
  done_on: null;
  outcome_note: null;
  interviews: [];
  is_waiting: false;
  waiting_since: null;
};

/** An application as the API sends it: applied to, or Shortlisted. */
export type AnyApplication = Application | ShortlistedApplication;

export function isShortlisted(app: AnyApplication): app is ShortlistedApplication {
  return app.status === "shortlisted";
}

/** The Shortlist (GLOSSARY.md): the Shortlisted ones, newest first. */
export function shortlistOf(apps: AnyApplication[]): ShortlistedApplication[] {
  return apps.filter(isShortlisted).toSorted((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
}

/** The applications the job seeker has applied to: everything but the Shortlist. */
export function appliedOf(apps: AnyApplication[]): Application[] {
  return apps.filter((app): app is Application => !isShortlisted(app));
}

/** Fields the job seeker can edit on the application itself; interviews have their own API. */
export type ApplicationFields = Omit<
  Application,
  "id" | "interviews" | "is_waiting" | "waiting_since" | "is_sample" | "created_at" | "updated_at"
>;

/**
 * How Add application adds it (BIG-286): applied on the job seeker's today, which the server doesn't
 * know, or from Add to shortlist, Shortlisted with no applied date.
 */
export type AddedAs = { status: "in_progress"; applied_on: string } | { status: "shortlisted"; applied_on?: never };

/** A new application from Add application's company and title, added as `AddedAs` says. */
export type NewApplication = Pick<ApplicationFields, "company" | "title"> & AddedAs;

/**
 * Whether one interview happened, as the Mark done dialog answers it (GLOSSARY.md, Abandoned): the
 * date it took place, the date it already has (kept), or null when it didn't happen.
 */
export type InterviewAnswer = { id: string; at: string | null };

/** A change to an application: its fields, and when marking it Done, the Mark done dialog's answers. */
export type ApplicationChanges = Partial<ApplicationFields> & { interviews?: InterviewAnswer[] };

/**
 * What a form sends: `at` is null while no date and time has been given. Validation refuses that
 * unless `noDate` is set: the job seeker chose no date (Date TBD, or Didn't happen on a Done
 * application), so null is sent and the interview is Unscheduled, or Abandoned.
 */
export type InterviewFields = Pick<Interview, "category" | "title" | InterviewNotesField | "prep_notes"> & {
  at: string | null;
  /** No date was chosen (Date TBD, or Didn't happen): `at` is sent as null. */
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
  shortlisted: { label: "Shortlisted" },
  in_progress: { label: "In progress" },
  done: { label: "Done" },
};

export const LOCATION_OPTIONS: Record<Location, Option> = {
  in_office: { label: "In-office" },
  remote: { label: "Remote" },
  hybrid: { label: "Hybrid" },
};

/** The location as one line of text: "In-office", "Remote", "Hybrid - 3x a week", or null when unset. */
/** The job posting's host name ("careers.example.com"), or null when there is no posting or it isn't a URL. */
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
  rejected: { label: "Rejected" },
  position_filled: { label: "Position filled" },
  withdrawn: { label: "Withdrawn" },
  no_open_position: { label: "No open position" },
  not_the_right_fit: { label: "Not the right fit" },
};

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

/**
 * "What this is:" on a journey's next interview (BIG-197): each interview category in plain words
 * for a viewer who doesn't know hiring jargon. Fixed text, without pronouns.
 */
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
 * The title after the category changes from `from` to `to`: it follows the category while it is
 * still the category's name, in any case as titles from before BIG-270 read "Hiring Manager", or blank,
 * and stays as the job seeker wrote it once they've edited it.
 */
export function titleForCategory(title: string, from: InterviewCategory, to: InterviewCategory): string {
  return title.trim() === "" || title.toLowerCase() === categoryLabel(from).toLowerCase() ? categoryLabel(to) : title;
}

export function isDone(app: Application) {
  return app.status === "done";
}

/** Unscheduled (GLOSSARY.md, docs/adr/0009): an upcoming interview with no date and time yet, shown as "Date TBD". */
export function isUnscheduled(interview: Pick<Interview, "at">): boolean {
  return interview.at === null;
}

/** What an Abandoned interview shows where its date would be. */
export const DIDNT_HAPPEN = "Didn’t happen";

/**
 * Abandoned (GLOSSARY.md, docs/adr/0009): an interview with no date on a Done application. It never
 * took place because the application ended first. Worked out, never stored, so Reopen makes it
 * Unscheduled again.
 */
export function isAbandoned(app: Pick<Application, "status">, interview: Pick<Interview, "at">): boolean {
  return app.status === "done" && interview.at === null;
}

/** An interview known to have a date: a Scheduled one. */
export type ScheduledInterview = Interview & { at: string };

/** Whether an interview is Scheduled: it has a date and time. */
export function isScheduled(interview: Interview): interview is ScheduledInterview {
  return interview.at !== null;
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

/** Interviews still ahead, soonest first, then Unscheduled ones in the order added. Abandoned ones never are. */
export function upcomingInterviews(app: Pick<Application, "interviews" | "status">): Interview[] {
  return app.interviews.filter((i) => !i.completed && !isAbandoned(app, i)).toSorted(byInterviewOrder);
}

/** The soonest interview still ahead, or the first Unscheduled one when none is Scheduled. */
export function nextInterview(app: Pick<Application, "interviews" | "status">): Interview | null {
  return upcomingInterviews(app)[0] ?? null;
}

/**
 * The interviews the Mark done dialog asks about, when an In progress application is marked Done
 * (BIG-222): its Unscheduled ones, and its Scheduled ones dated after `now`, in Round order. Empty for
 * a Done application, whose outcome can change without asking again.
 */
export function interviewsToAsk(app: Pick<Application, "interviews" | "status">, now: Date): Interview[] {
  if (app.status === "done") return [];
  return app.interviews.filter((i) => i.at === null || Date.parse(i.at) > now.getTime()).toSorted(byInterviewOrder);
}

/** The soonest Scheduled interview still ahead, if any. */
export function nextScheduledInterview(app: Pick<Application, "interviews" | "status">): ScheduledInterview | null {
  return upcomingInterviews(app).find(isScheduled) ?? null;
}

/**
 * Round number (GLOSSARY.md, docs/adr/0007): the interview's place among its application's
 * interviews by date, counting from 1, worked out on each read and never stored. Interviews at the
 * same time count in the order they were added, so deleting one renumbers the later ones, and
 * Unscheduled ones come last in the order added (docs/adr/0009). The order is the API's
 * (byInterviewOrder), applied here again so the number doesn't depend on the list arriving sorted.
 * 0 when the interview isn't the application's.
 */
export function roundNumber(app: Pick<Application, "interviews">, interview: Pick<Interview, "id">): number {
  return app.interviews.toSorted(byInterviewOrder).findIndex((i) => i.id === interview.id) + 1;
}

/**
 * An application's interviews from the latest Round to Round 1, so Unscheduled ones come first: the
 * order its interview pages are prefetched in (BIG-205).
 */
export function interviewsLatestFirst(app: Pick<Application, "interviews">): Interview[] {
  return app.interviews.toSorted(byInterviewOrder).toReversed();
}

/** "Round 3 · Retrospective System Design": an interview's title with its round number before it. */
export function roundTitle(round: number, title: string): string {
  return `Round ${round} · ${title}`;
}

/** The latest completed interview. */
export function lastCompletedInterview(app: Application): Interview | null {
  return app.interviews.findLast((i) => i.completed) ?? null;
}

/** Home's counts: In progress applications, Offers, upcoming interviews, and applications waiting to hear back. */
export function getStats(apps: Application[]) {
  const open = apps.filter((a) => !isDone(a));
  return {
    inProgress: open.length,
    offers: apps.filter((a) => isDone(a) && a.outcome === "offer").length,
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
export type SummaryCount = { id: "in-progress" | "offers" | "done" | "coming-up" | "date-tbd" | "completed"; text: string };

/** Home's Next up: the soonest Scheduled upcoming interview of an In progress application, if any. */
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
    .filter((a) => !isDone(a))
    .flatMap((a) => dated(a, upcomingInterviews(a).filter(isScheduled)))
    .toSorted(byDate);
}

/**
 * Unscheduled interviews of open applications: Home's "Date TBD" group and its "awaiting a
 * date" count, in the order of the applications, then each one's order added.
 */
export function getUnscheduled(apps: Application[]): DatedInterview<Interview>[] {
  return apps.filter((a) => !isDone(a)).flatMap((a) => dated(a, upcomingInterviews(a).filter(isUnscheduled)));
}

/**
 * The interviews calendar's interviews, by date: every Scheduled one of open applications, and the
 * completed ones of Done applications (BIG-206). A Done application's interviews still to come never
 * happen, and an Unscheduled interview has no day to show on.
 */
export function getCalendarInterviews(apps: Application[]): DatedInterview[] {
  return apps
    .flatMap((a) => dated(a, (isDone(a) ? a.interviews.filter((i) => i.completed) : a.interviews).filter(isScheduled)))
    .toSorted(byDate);
}

/**
 * The interviews page's Completed list (BIG-308): every Completed interview, of In progress and Done
 * applications alike, newest first. Unscheduled and Abandoned interviews have no date, so are never
 * Completed.
 */
export function getCompleted(apps: Application[]): DatedInterview[] {
  return apps
    .flatMap((a) => dated(a, a.interviews.filter((i) => i.completed).filter(isScheduled)))
    .toSorted(byDate)
    .toReversed();
}

/** The interviews page's summary line (BIG-308), the counts that aren't zero: "4 coming up · 2 Date TBD · 9 completed". */
export function interviewsSummary(apps: Application[]): SummaryCount[] {
  const counts: [SummaryCount["id"], number, string][] = [
    ["coming-up", getUpcoming(apps).length, "coming up"],
    ["date-tbd", getUnscheduled(apps).length, DATE_TBD],
    ["completed", getCompleted(apps).length, "completed"],
  ];
  return counts.filter(([, n]) => n > 0).map(([id, n, text]) => ({ id, text: `${n} ${text}` }));
}

export type ApplicationGroup = {
  id: "waiting" | "unscheduled" | "scheduled" | "offer" | "done";
  label: string;
  applications: Application[];
};

/** Done applications that ended without an Offer: the applications list's optional Done group. */
export function doneWithoutOffer(apps: Application[]): Application[] {
  return apps.filter((a) => isDone(a) && a.outcome !== "offer");
}

/** "Next round · date TBD": the progress of an In progress application whose upcoming interviews are all Unscheduled. */
export const UNSCHEDULED_PROGRESS_LABEL = "Next round · date TBD";

/**
 * The applications list's groups, in progress order, furthest along first: Interview scheduled (In
 * progress, a Scheduled interview ahead), Next round · date TBD (In progress, only Unscheduled
 * interviews ahead), Waiting (In progress, nothing upcoming) and Offer (Done with outcome Offer).
 * Then Done, the other Done applications. Only the groups `shown` are kept (In progress ones and
 * Offers by default), and empty groups are left out.
 */
export function getApplicationGroups(apps: Application[], { shown = "all" }: { shown?: ProgressFilter } = {}): ApplicationGroup[] {
  const open = apps.filter((a) => !isDone(a));
  const groups: ApplicationGroup[] = [
    { id: "scheduled", label: "Interview scheduled", applications: open.filter((a) => nextScheduledInterview(a)) },
    {
      id: "unscheduled",
      label: UNSCHEDULED_PROGRESS_LABEL,
      applications: open.filter((a) => !a.is_waiting && !nextScheduledInterview(a)),
    },
    { id: "waiting", label: "Waiting", applications: open.filter((a) => a.is_waiting) },
    { id: "offer", label: "Offer", applications: apps.filter((a) => isDone(a) && a.outcome === "offer") },
    { id: "done", label: "Done", applications: doneWithoutOffer(apps) },
  ];
  return groups.filter((g) => g.applications.length > 0 && shows(shown, g.id));
}

/**
 * Home's applications card (BIG-253): the applications list's groups for All (In progress
 * ones and Offers, never Done), each group's applications in the list's progress order.
 */
export function applicationsCardGroups(apps: Application[]): ApplicationGroup[] {
  return getApplicationGroups(apps).map((group) => ({
    ...group,
    applications: sortApplications(group.applications, { shown: group.id }).map((row) => row.application),
  }));
}

/**
 * What the applications list shows (BIG-252): All (In progress applications and Offers, the
 * default) or one progress value, Done included. In the URL as `?progress=waiting`.
 */
export type ProgressFilter = "all" | ApplicationGroup["id"];

/** The progress values, in progress order: the filter's choices after All. */
export const PROGRESS_VALUES = [
  "scheduled",
  "unscheduled",
  "waiting",
  "offer",
  "done",
] as const satisfies readonly ApplicationGroup["id"][];

/** A progress value named in the URL, or All for anything else. */
export function parseProgressFilter(value: string | null | undefined): ProgressFilter {
  return PROGRESS_VALUES.find((progress) => progress === value) ?? "all";
}

function shows(shown: ProgressFilter, group: ApplicationGroup["id"]): boolean {
  if (shown === "all") return group !== "done";
  return group === shown;
}

/**
 * How many applications each choice of the progress filter shows: All, then each progress value.
 * Applications in no group (In progress, not Waiting, nothing ahead) count for none.
 */
export function progressCounts(apps: Application[]): Record<ProgressFilter, number> {
  const counts: Record<ProgressFilter, number> = { all: 0, scheduled: 0, unscheduled: 0, waiting: 0, offer: 0, done: 0 };
  for (const app of apps) {
    const group = groupOf(app);
    if (group === null) continue;
    counts[group] += 1;
    if (shows("all", group)) counts.all += 1;
  }
  return counts;
}

/**
 * The line under the applications page's heading (BIG-252): "12 In progress · 1 Offer · 4 Done", the
 * counts that aren't zero. Done counts the Done applications that aren't Offers.
 */
export function applicationsSummary(apps: Application[]): SummaryCount[] {
  const offers = apps.filter((a) => isDone(a) && a.outcome === "offer").length;
  const counts: [SummaryCount["id"], number, string, string][] = [
    ["in-progress", apps.filter((a) => !isDone(a)).length, "In progress", "In progress"],
    ["offers", offers, "Offer", "Offers"],
    ["done", doneWithoutOffer(apps).length, "Done", "Done"],
  ];
  return counts.filter(([, n]) => n > 0).map(([id, n, one, many]) => ({ id, text: count(n, one, many) }));
}

/**
 * The orders the applications list can be sorted in (BIG-209), one per column. Progress,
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
  offer: "Offer",
  done: "Done",
};

/** The group an application is in, as getApplicationGroups places it; null for one in none. */
function groupOf(app: Application): ApplicationGroup["id"] | null {
  if (isDone(app)) return app.outcome === "offer" ? "offer" : "done";
  if (app.is_waiting) return "waiting";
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

function byGroup(order: ApplicationGroup["id"][]): Compare {
  return (a, b) => order.indexOf(groupOf(a)!) - order.indexOf(groupOf(b)!);
}

const byCompany = inTurn(
  byText((a) => a.company),
  byText((a) => a.title),
);

/** Within the same group: the rule only applies between two applications of `group`. */
function within(group: ApplicationGroup["id"], rule: Compare): Compare {
  return (a, b) => (groupOf(a) === group && groupOf(b) === group ? rule(a, b) : 0);
}

const COMPARE: Record<ApplicationSort, Compare> = {
  // Furthest along first: the highest Round booked, then the highest Round awaiting a date, then
  // the most interviews behind a Waiting one.
  progress: inTurn(
    byGroup(["scheduled", "unscheduled", "waiting", "offer", "done"]),
    within("scheduled", (a, b) => nextRound(b) - nextRound(a)),
    within("scheduled", byTime(nextAt)),
    within("unscheduled", (a, b) => nextRound(b) - nextRound(a)),
    within("waiting", (a, b) => completedCount(b) - completedCount(a)),
    within("waiting", byTime(waitingSince)),
    byCompany,
  ),
  application: byCompany,
  // Soonest interview first, then those whose next date is TBD, then the longest wait, then Offers.
  next: inTurn(
    byGroup(["scheduled", "unscheduled", "waiting", "offer", "done"]),
    within("scheduled", byTime(nextAt)),
    within("waiting", byTime(waitingSince)),
    byCompany,
  ),
  location: inTurn(
    (a, b) => Number(!a.location) - Number(!b.location),
    byText((a) => locationText(a) ?? ""),
    byCompany,
  ),
};

/**
 * The applications list's rows in `sort` order (BIG-209), those `shown` (BIG-252): by default In
 * progress applications and Offers, all in the one order (BIG-249). Progress and Next put the Done
 * ones last, as they have no interview ahead; ties fall back to company order.
 */
export function sortApplications(
  apps: Application[],
  { sort = "progress", shown = "all" }: { sort?: ApplicationSort; shown?: ProgressFilter } = {},
): ApplicationListRow[] {
  return apps
    .filter((app) => {
      const group = groupOf(app);
      return group !== null && shows(shown, group);
    })
    .toSorted(COMPARE[sort])
    .map((application) => {
      const id = groupOf(application)!;
      return { application, group: { id, label: PROGRESS_LABELS[id] } };
    });
}

/**
 * The cache tag of one job seeker's applications and their interviews: the read Home and
 * the application page share (`getApplications` in src/lib/api.ts). Every Server Action that
 * changes either, signing out and deleting the account expire it.
 */
export function applicationsTag(jobSeekerId: string) {
  return `applications:${jobSeekerId}`;
}

/**
 * The application page's interviews (BIG-174): the next one, the others still ahead, the completed
 * ones, newest first, and a Done application's Abandoned ones, in Round order (BIG-222).
 */
export type InterviewSections = { next: Interview | null; later: Interview[]; completed: Interview[]; abandoned: Interview[] };

export function interviewSections(app: Application): InterviewSections {
  const [next = null, ...later] = upcomingInterviews(app);
  return {
    next,
    later,
    completed: app.interviews.filter((i) => i.completed).toReversed(),
    abandoned: app.interviews.filter((i) => isAbandoned(app, i)).toSorted(byInterviewOrder),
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
 * A takeaway for next time shown on an upcoming interview's prep (BIG-181), or, read the other way,
 * an upcoming interview a completed one's takeaway shows on. `rule` says which rule linked them:
 * `same_application`, or `same_category`, the same interview category at another application.
 */
export type PrepTakeaway = {
  rule: "same_application" | "same_category";
  application: Pick<Application, "id" | "company">;
  interview: Interview;
  /** The interview's round number in its application, for "Shows on Round 3 · …" (BIG-202). */
  round: number;
};

/** What an upcoming interview's prep looks back at: the takeaways that apply, and They asked last time. */
export type PrepLookBack = {
  takeaways: PrepTakeaway[];
  /** What they asked at the same application's latest completed interview, when it has questions. */
  theyAsked: { from: Interview; questions: string[] } | null;
};

/**
 * Whether an interview can be a source of takeaways: it is over, completed or Abandoned (BIG-222). A
 * lesson written for an interview that never took place still carries over.
 */
function isOver(app: Application, interview: Interview): boolean {
  return interview.completed || isAbandoned(app, interview);
}

/** What counts as having a takeaway to show: one over (isOver) with a takeaway for next time. */
type Counts = (candidate: DatedInterview<Interview>) => boolean;

const hasTakeaway: Counts = ({ application, interview }) => isOver(application, interview) && Boolean(interview.takeaway?.trim());

const DAY_MS = 86_400_000;

/**
 * When a source of takeaways counts as from, to find the latest one; never shown. A completed
 * interview's date. An Abandoned one has none, so it counts as from the end of the day its
 * application ended (its done date), or, for one Done before Bigfoot kept that date, its last dated
 * interview, or the day it was applied for.
 */
function overAt({ application, interview }: DatedInterview<Interview>): number {
  if (interview.at !== null) return Date.parse(interview.at);
  if (application.done_on) return parseDay(application.done_on).getTime() + DAY_MS - 1;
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
 * The takeaways an upcoming interview's prep shows (BIG-181), at most two, nothing stored about
 * where a takeaway goes: first, from the latest interview of the same application that is over
 * (completed, or Abandoned, BIG-222) and has a takeaway for next time; then, from the job seeker's
 * latest such interview of the same category at another application, Done ones included (a lesson from a rejected application is still a
 * lesson). The two rules never pick the same interview, as the second looks only at other
 * applications, so each takeaway shows once.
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
 * Where a completed or Abandoned interview's takeaway for next time shows (BIG-181), prepTakeaways read the
 * other way, as if it has one: the soonest upcoming interview of its application whose prep shows
 * it, and the soonest upcoming interview of the same category at another In progress application whose
 * prep shows it. Empty for an upcoming interview, and when neither exists yet or a later
 * takeaway shows instead.
 */
export function takeawayShowsOn(apps: Application[], app: Application, interview: Interview): PrepTakeaway[] {
  if (!isOver(app, interview)) return [];
  const counts: Counts = (candidate) => candidate.interview.id === interview.id || hasTakeaway(candidate);
  const showsOn = (target: DatedInterview<Interview>, rule: PrepTakeaway["rule"]) =>
    findTakeaways(apps, target.application, target.interview, counts).some((t) => t.rule === rule && t.interview.id === interview.id);
  const own = dated(app, upcomingInterviews(app)).find((target) => showsOn(target, "same_application"));
  const elsewhere = [...getUpcoming(apps), ...getUnscheduled(apps)].find(
    (target) => target.application.id !== app.id && target.interview.category === interview.category && showsOn(target, "same_category"),
  );
  return linked(own, elsewhere);
}

/** The Takeaways for next time of an application's interviews, newest interview first: what a Done one's outcome card lists. */
export function takeaways(app: Application): { from: Interview; text: string }[] {
  return app.interviews
    .filter((i) => i.takeaway?.trim())
    .map((from) => ({ from, text: (from.takeaway ?? "").trim() }))
    .toReversed();
}

/**
 * How a Done application got there, for its outcome card: "After 2 interviews, 27 days from
 * applying." It counts completed interviews, and the days part needs a done date.
 */
export function outcomeSummary(app: Pick<Application, "interviews" | "applied_on" | "done_on">): string {
  const completed = app.interviews.filter((i) => i.completed).length;
  const after = completed === 0 ? "Before any interview" : `After ${count(completed, "interview", "interviews")}`;
  if (!app.done_on) return `${after}.`;
  const days = calendarDaysBetween(parseDay(app.applied_on), parseDay(app.done_on));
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
 * Where an application stands, as the applications list groups it: Waiting, Next round · date TBD
 * (only Unscheduled interviews ahead), Interview scheduled, Offer, or Done with its outcome
 * ("Done · Rejected").
 */
export function applicationProgress(app: Application): Progress {
  if (isDone(app)) {
    if (app.outcome === "offer") return { id: "offer", label: "Offer" };
    return { id: "done", label: app.outcome ? `Done · ${OUTCOME_OPTIONS[app.outcome].label}` : "Done" };
  }
  if (nextScheduledInterview(app)) return { id: "scheduled", label: "Interview scheduled" };
  return nextInterview(app) ? { id: "unscheduled", label: UNSCHEDULED_PROGRESS_LABEL } : { id: "waiting", label: "Waiting" };
}
