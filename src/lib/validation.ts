// The API's own rules (api/app/models.py), run by the forms and again by the Server Actions, because
// anyone can call those with any values. FastAPI and the database still check everything; this only
// answers sooner.

import { ACCESS_TOKEN_NAME_MAX, PASSCODE_MAX_LENGTH, PASSCODE_MIN_LENGTH, SHARE_LINK_LABEL_MAX } from "@/lib/account";
import {
  APPLICATION_MAX_LENGTHS,
  CAUSES,
  causeOutcome,
  INTERVIEW_CATEGORIES,
  INTERVIEW_NOTES_FIELDS,
  INTERVIEW_NOTES_LABELS,
  INTERVIEW_NOTES_MAX_LENGTHS,
  INTERVIEW_PREP_NOTES_MAX_LENGTH,
  INTERVIEW_TITLE_MAX_LENGTH,
  INTERVIEWS_PER_APPLICATION_MAX,
  LOCATIONS,
  OFFICE_DAYS,
  OUTCOMES,
  PARTICIPANT_MAX_LENGTHS,
  PARTICIPANTS_PER_INTERVIEW_MAX,
  SOURCES,
  STATUSES,
  type ApplicationFields,
  type Cause,
  type InterviewFields,
} from "@/lib/applications";
import { count, DATE_TBD } from "@/lib/format";
import { LINK_OR_DETAILS } from "@/lib/posting-links";

/** A message for each field that needs fixing, keyed by field name; empty when all is well. */
export type FieldErrors<Field extends string = string> = Partial<Record<Field, string>>;

/** The Posting link rule the API and database use: http or https, then no spaces. */
const HTTP_URL = /^https?:\/\/\S+$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const STATUS_SET = new Set<unknown>(STATUSES);
const OUTCOME_SET = new Set<unknown>(OUTCOMES);
const CAUSE_SET = new Set<unknown>(CAUSES);
const CATEGORY_SET = new Set<unknown>(INTERVIEW_CATEGORIES);
const LOCATION_SET = new Set<unknown>(LOCATIONS);
const SOURCE_SET = new Set<unknown>(SOURCES);
const OFFICE_DAYS_SET = new Set<unknown>(OFFICE_DAYS);

const APPLICATION_LABELS: Record<keyof ApplicationFields, string> = {
  company: "Company",
  title: "Title",
  posting_url: "Posting link",
  location: "Location",
  office_days: "Days in office",
  salary: "Salary",
  applied_on: "Applied date",
  source: "Source",
  status: "Status",
  outcome: "Outcome",
  cause: "Cause",
  closed_on: "Closed date",
  outcome_note: "Outcome note",
};

/** True for an http or https URL, the only kind the API stores. */
export function isHttpUrl(value: string) {
  return HTTP_URL.test(value);
}

/** True for a real calendar date written YYYY-MM-DD. */
function isIsoDate(value: string) {
  if (!ISO_DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function isTimestamp(value: string) {
  return value.includes("T") && !Number.isNaN(Date.parse(value));
}

function tooLong(label: string, max: number) {
  return `${label} can be at most ${count(max)} characters.`;
}

/** Text the job seeker must give; null or blank is missing. */
function requiredText(value: unknown, label: string, max: number) {
  if (typeof value !== "string" || value.trim() === "") return `Enter the ${label.toLowerCase()}.`;
  if (value.length > max) return tooLong(label, max);
  return null;
}

/** Text the job seeker may leave out; null or blank is none. */
function optionalText(value: unknown, label: string, max: number) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return `${label} must be text.`;
  if (value.length > max) return tooLong(label, max);
  return null;
}

function postingUrl(value: unknown) {
  const label = APPLICATION_LABELS.posting_url;
  const problem = optionalText(value, label, APPLICATION_MAX_LENGTHS.posting_url);
  if (problem || typeof value !== "string" || value.trim() === "") return problem;
  return isHttpUrl(value.trim()) ? null : "Enter a link that starts with http:// or https://.";
}

/** Keys that aren't fields at all: the API refuses them, so they are reported, not dropped. */
function unknownFields(input: object, known: readonly string[]): FieldErrors {
  const allowed = new Set(known);
  return Object.fromEntries(
    Object.keys(input)
      .filter((key) => !allowed.has(key))
      .map((key) => [key, "This isn’t a field Bigfoot stores."]),
  );
}

type ApplicationInput = Partial<Record<keyof ApplicationFields | "interviews", unknown>>;

/** Company and Title (required), and Salary, Posting link and outcome note (optional). */
function applicationTextErrors(fields: ApplicationInput, creating: boolean): FieldErrors {
  const errors: FieldErrors = {};
  for (const name of ["company", "title"] as const) {
    const problem = (creating || name in fields) && requiredText(fields[name], APPLICATION_LABELS[name], APPLICATION_MAX_LENGTHS[name]);
    if (problem) errors[name] = problem;
  }
  const salary = optionalText(fields.salary, APPLICATION_LABELS.salary, APPLICATION_MAX_LENGTHS.salary);
  if (salary) errors.salary = salary;
  const url = postingUrl(fields.posting_url);
  if (url) errors.posting_url = url;
  const note = optionalText(fields.outcome_note, APPLICATION_LABELS.outcome_note, APPLICATION_MAX_LENGTHS.outcome_note);
  if (note) errors.outcome_note = note;
  return errors;
}

/**
 * The location, one of its choices or none, and its office days: 1 to 4, and only for Hybrid. A
 * change that sends days without a location leaves that check to the API, which knows the saved one.
 */
function locationErrors(fields: ApplicationInput): FieldErrors {
  const errors: FieldErrors = {};
  const { location, office_days: days } = fields;
  if (location !== undefined && location !== null && !LOCATION_SET.has(location)) errors.location = "Choose a location.";
  if (days === undefined || days === null) return errors;
  if (!OFFICE_DAYS_SET.has(days)) errors.office_days = `Choose ${OFFICE_DAYS[0]} to ${OFFICE_DAYS.at(-1)} days in office.`;
  else if ("location" in fields && location !== "hybrid") errors.office_days = "Only a Hybrid location has days in office.";
  return errors;
}

/** The outcome's problem given the status: only a Closed application has one, and it must. */
function outcomeError(status: unknown, outcome: unknown) {
  if (outcome !== null && !OUTCOME_SET.has(outcome)) return "Choose an outcome.";
  if (status === "closed" && outcome === null) return "Choose an outcome for a Closed application.";
  if (status === "active" && outcome !== null) return "Only a Closed application has an outcome.";
  return null;
}

/** The cause's problem given the status and outcome: only on a Closed application, and only with its outcome. */
function causeError(status: unknown, outcome: unknown, cause: unknown) {
  if (cause === null) return null;
  if (!CAUSE_SET.has(cause)) return "Choose a cause.";
  if (status === "active") return "Only a Closed application has a cause.";
  if (OUTCOME_SET.has(outcome) && causeOutcome(cause as Cause) !== outcome) return "Choose a cause that goes with the outcome.";
  return null;
}

/** Status, and the outcome and cause that go with it. */
function statusErrors(fields: ApplicationInput, creating: boolean): FieldErrors {
  const errors: FieldErrors = {};
  const status = "status" in fields ? fields.status : creating ? "active" : undefined;
  if (status !== undefined && !STATUS_SET.has(status)) errors.status = "Choose a status.";
  const outcome = outcomeError(status, fields.outcome ?? null);
  if (outcome) errors.outcome = outcome;
  const cause = causeError(status, fields.outcome, fields.cause ?? null);
  if (cause) errors.cause = cause;
  return errors;
}

/**
 * The Close dialog's answers, as the API checks their shape: only with a change that
 * closes the application, each one an interview id and a date and time or Cancelled, no interview
 * twice. Whether each id is the application's and each date is in the past is the API's to say.
 */
function answersErrors(fields: ApplicationInput, creating: boolean): FieldErrors {
  if (!("interviews" in fields)) return {};
  if (creating || fields.status !== "closed") return { interviews: "Say what became of interviews only when closing it." };
  const answers = fields.interviews;
  if (!Array.isArray(answers) || answers.length > INTERVIEWS_PER_APPLICATION_MAX) return { interviews: "Answer for each interview." };
  const ids = new Set<unknown>();
  for (const answer of answers) {
    const problem = answerError(answer, ids);
    if (problem) return { interviews: problem };
  }
  return {};
}

/**
 * One answer's problem: an interview id not already answered, and either Cancelled, with no date,
 * or a date and time. Adds the id to `ids`.
 */
function answerError(answer: unknown, ids: Set<unknown>): string | null {
  const fields = (answer ?? {}) as Record<string, unknown>;
  const { id, at, cancelled } = fields;
  if (typeof id !== "string" || ids.has(id)) return "Answer once for each interview.";
  ids.add(id);
  if (cancelled === true) return "at" in fields ? "Choose Cancelled or when it happened, not both." : null;
  if (cancelled !== undefined && cancelled !== false) return "Choose Cancelled or when it happened.";
  return typeof at === "string" && isTimestamp(at) ? null : "Enter when it happened.";
}

/** The applied date, the source, and the closed date, each when sent. */
function datesAndSourceErrors(fields: ApplicationInput): FieldErrors {
  const errors: FieldErrors = {};
  // Optional when creating (the API defaults it to today), but never cleared once set.
  if ("applied_on" in fields && (typeof fields.applied_on !== "string" || !isIsoDate(fields.applied_on))) {
    errors.applied_on = "Enter the date you applied.";
  }
  // Optional when creating (the API defaults it to Applied to the posting), but never cleared.
  if ("source" in fields && !SOURCE_SET.has(fields.source)) errors.source = "Choose how you applied.";
  // Optional, and only for a Closed application: the API checks that against the saved status.
  const closedOn = fields.closed_on;
  if (closedOn !== undefined && closedOn !== null && (typeof closedOn !== "string" || !isIsoDate(closedOn))) {
    errors.closed_on = "Enter the date it ended.";
  }
  return errors;
}

/**
 * Problems with an application's fields. `creating` checks a whole new application, so Company
 * and Title are required; otherwise only the fields given are checked, as a change.
 */
export function applicationErrors(input: unknown, { creating }: { creating: boolean }): FieldErrors {
  if (typeof input !== "object" || input === null) return { form: "Nothing to save." };
  const fields = input as ApplicationInput;
  const errors: FieldErrors = unknownFields(input, [...Object.keys(APPLICATION_LABELS), "interviews"]);
  Object.assign(errors, answersErrors(fields, creating));
  Object.assign(errors, applicationTextErrors(fields, creating), locationErrors(fields));
  Object.assign(errors, datesAndSourceErrors(fields));
  return Object.assign(errors, statusErrors(fields, creating));
}

/** The fields a posting has (GLOSSARY.md): an application's, without applying or ending it. */
const POSTING_FIELDS = ["company", "title", "posting_url", "location", "office_days", "salary"] as const;

/**
 * Problems with a posting's fields, as `applicationErrors` checks the same ones: `creating` checks a
 * whole new posting, so Company and Title are required; otherwise only the fields given, as a change.
 */
export function postingErrors(input: unknown, { creating }: { creating: boolean }): FieldErrors {
  if (typeof input !== "object" || input === null) return { form: "Nothing to save." };
  const fields = input as ApplicationInput;
  const errors: FieldErrors = unknownFields(input, POSTING_FIELDS);
  return Object.assign(errors, applicationTextErrors(fields, creating), locationErrors(fields));
}

/**
 * The link is any one line up to the posting link's length, since what isn't a posting link is the
 * API's to say. `applying` is Add application, which also sends the applied date; Save posting doesn't.
 */
export function fromLinkErrors(input: unknown, { applying }: { applying: boolean }): FieldErrors {
  if (typeof input !== "object" || input === null) return { form: "Nothing to save." };
  const { posting_url: link, ...details } = input as Record<string, unknown>;
  const errors = unknownFields(input, ["posting_url", "company", "title", ...(applying ? ["applied_on", "source"] : [])]);
  if (typeof link !== "string" || link.trim() === "") errors.posting_url = LINK_OR_DETAILS;
  else if (link.length > APPLICATION_MAX_LENGTHS.posting_url)
    errors.posting_url = tooLong("Posting link", APPLICATION_MAX_LENGTHS.posting_url);
  const { company, title, applied_on, source } = applicationErrors(details, { creating: false });
  return Object.fromEntries(Object.entries({ company, title, applied_on, source, ...errors }).filter(([, problem]) => problem));
}

/**
 * What's wrong with the order of an application's dates, as the API checks it: the closed date is
 * never before the applied date nor after `today` (the viewer's, YYYY-MM-DD). `changes` holds the
 * dates being saved; the others come from `saved`. Null when they're in order.
 */
export function dateOrderError(
  changes: { applied_on?: string; closed_on?: string | null },
  saved: { applied_on: string; closed_on: string | null },
  today: string,
): string | null {
  const appliedOn = changes.applied_on ?? saved.applied_on;
  const closedOn = changes.closed_on === undefined ? saved.closed_on : changes.closed_on;
  if (!closedOn) return null;
  if (closedOn < appliedOn) {
    return "closed_on" in changes
      ? "The closed date can’t be before the applied date."
      : "The applied date can’t be after the closed date.";
  }
  return "closed_on" in changes && closedOn > today ? "The closed date can’t be in the future." : null;
}

type InterviewInput = Partial<Record<keyof InterviewFields, unknown>>;

function interviewCategoryError(fields: InterviewInput, creating: boolean) {
  return (creating || "category" in fields) && !CATEGORY_SET.has(fields.category) ? "Choose an interview category." : null;
}

/** The title's problem: required when creating, and never cleared by a change. */
function interviewTitleError(fields: InterviewInput, creating: boolean) {
  return creating || "title" in fields ? requiredText(fields.title, "Title", INTERVIEW_TITLE_MAX_LENGTH) : null;
}

/** Whether no date and time was given. */
const isBlankDate = (at: unknown) => at === undefined || at === null || at === "";

/**
 * Where the date can be left out, the choice that leaves it out: Date TBD. Null where it isn't
 * offered, a Closed application's interview that isn't Cancelled, so no message points at it.
 */
export type NoDateChoice = typeof DATE_TBD | null;

/**
 * docs/adr/0009: creating, or a change that sends `at`, needs a date and time or the no-date choice,
 * since nothing is assumed from a date left empty. `latest` keeps a Closed application's interviews in the past.
 */
function interviewDateError(fields: InterviewInput, creating: boolean, choice: NoDateChoice, latest?: Date) {
  if (fields.noDate !== undefined && typeof fields.noDate !== "boolean") return `Choose ${choiceText(choice)}.`;
  if (fields.noDate === true) return noDateError(fields.at, choice);
  if (!creating && !("at" in fields) && fields.noDate === undefined) return null;
  if (isBlankDate(fields.at)) return missingDateError(creating, choice);
  return timestampError(fields.at, latest);
}

/** "a date and time, or Date TBD", or just "a date and time" where no no-date choice is offered. */
function choiceText(choice: NoDateChoice) {
  return choice ? `a date and time, or ${choice}` : "a date and time";
}

/** A date and time given: a real one, and no later than `latest` when that is set. */
function timestampError(at: unknown, latest: Date | undefined) {
  if (typeof at !== "string" || !isTimestamp(at)) return "Enter a date and time.";
  return latest && Date.parse(at) > latest.getTime() ? "Enter a date and time in the past: the application is Closed." : null;
}

/** The no-date choice made: fine with no date where it's offered. */
function noDateError(at: unknown, choice: NoDateChoice) {
  if (!choice) return "Enter the date and time.";
  return isBlankDate(at) ? null : `Choose a date and time, or ${choice}, not both.`;
}

/** No date and no no-date choice: Add interview's checkbox is chosen, Edit details' switch is turned on. */
function missingDateError(creating: boolean, choice: NoDateChoice) {
  if (!choice) return "Enter the date and time.";
  return creating ? `Enter the date and time, or choose ${choice}.` : `Enter the date and time, or turn on ${choice}.`;
}

/**
 * The Close dialog's problem with one interview marked as happened: it needs a date and time
 * before `now`, and not before the day it was applied for (`appliedOn`, YYYY-MM-DD, compared with
 * the date's day in the viewer's time zone).
 */
export function happenedError(at: string | null, appliedOn: string, now: Date): string | null {
  if (at === null || !isTimestamp(at)) return "Enter when it happened.";
  const when = new Date(at);
  if (when.getTime() > now.getTime()) return "Enter a date and time in the past.";
  const day = `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, "0")}-${String(when.getDate()).padStart(2, "0")}`;
  return day < appliedOn ? "Enter a date on or after the day you applied." : null;
}

/** The participants' problem: at least one when creating, and never emptied by a change. */
function interviewParticipantsError(fields: InterviewInput, creating: boolean) {
  return creating || "participants" in fields ? (participantsError(fields.participants)?.message ?? null) : null;
}

/**
 * What's wrong with an interview's participants, as the API checks them: 1 to 20, each with a role
 * and maybe a name, no one listed twice. Null when they're fine. `index` is the first one with a
 * problem, so a form can mark it; undefined when the problem is the list itself.
 */
export function participantsError(value: unknown): { message: string; index?: number } | null {
  if (!Array.isArray(value) || value.length === 0) return { message: "Add at least one person you’re meeting." };
  if (value.length > PARTICIPANTS_PER_INTERVIEW_MAX) {
    return { message: `An interview can have at most ${PARTICIPANTS_PER_INTERVIEW_MAX} people.` };
  }
  return peopleError(value);
}

/** The first person in the list with a problem, and what it is; null when everyone is fine. */
function peopleError(value: unknown[]): { message: string; index: number } | null {
  const ids = new Set<unknown>();
  for (const [index, participant] of value.entries()) {
    const { id, role, name } = (participant ?? {}) as Record<string, unknown>;
    const problem = personError(role, name) ?? (id !== undefined && ids.has(id) ? "Each person can be listed once." : null);
    if (problem) return { message: problem, index };
    ids.add(id ?? Symbol());
  }
  return null;
}

/** One participant's problem: a role is required, a name optional, both within their limits and visible. */
function personError(role: unknown, name: unknown): string | null {
  if (typeof role !== "string" || role.trim() === "") return "Enter each person’s role.";
  const problem =
    (role.length > PARTICIPANT_MAX_LENGTHS.role ? tooLong("Role", PARTICIPANT_MAX_LENGTHS.role) : null) ??
    optionalText(name, "Name", PARTICIPANT_MAX_LENGTHS.name);
  if (problem) return problem;
  return CONTROL_CHARACTERS.test(`${role}${name ?? ""}`) ? "Use only characters you can see." : null;
}

function interviewCancelledError(fields: InterviewInput): string | null {
  return "cancelled" in fields && typeof fields.cancelled !== "boolean" ? "Choose whether it was cancelled." : null;
}

/**
 * Without `creating`, only the fields given are checked, as a change, and none of those can be
 * cleared. `latest` is the latest date allowed, for a Closed application's interview.
 */
export function interviewErrors(
  input: unknown,
  options: { creating?: boolean; noDateChoice?: NoDateChoice; latest?: Date } = {},
): FieldErrors {
  // Creating only when asked; Date TBD offered unless another choice, or none, is given.
  const creating = options.creating === true;
  const choice = options.noDateChoice === undefined ? DATE_TBD : options.noDateChoice;
  if (typeof input !== "object" || input === null) return { form: "Nothing to save." };
  const fields = input as InterviewInput;
  const errors: FieldErrors = unknownFields(input, [
    "category",
    "title",
    "at",
    "noDate",
    "cancelled",
    ...INTERVIEW_NOTES_FIELDS,
    "prep_notes",
    "participants",
  ]);
  const required = {
    category: interviewCategoryError(fields, creating),
    title: interviewTitleError(fields, creating),
    at: interviewDateError(fields, creating, choice, options.latest),
    participants: interviewParticipantsError(fields, creating),
    cancelled: interviewCancelledError(fields),
  };
  for (const [field, problem] of Object.entries(required)) if (problem) errors[field] = problem;
  for (const field of INTERVIEW_NOTES_FIELDS) {
    const problem = optionalText(fields[field], INTERVIEW_NOTES_LABELS[field], INTERVIEW_NOTES_MAX_LENGTHS[field]);
    if (problem) errors[field] = problem;
  }
  const prepNotes = optionalText(fields.prep_notes, "Prep notes", INTERVIEW_PREP_NOTES_MAX_LENGTH);
  if (prepNotes) errors.prep_notes = prepNotes;
  return errors;
}

/** Control characters, and the invisible ones that reorder text, as the API refuses them in names. */
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f-\u009f؜‎‏‪-‮⁦-⁩]/;

/** What's wrong with a new access token's name, as the API checks it; null when it's fine. */
export function accessTokenNameError(name: unknown): string | null {
  const problem = requiredText(name, "Name", ACCESS_TOKEN_NAME_MAX);
  if (problem) return problem;
  return CONTROL_CHARACTERS.test(name as string) ? "Use only characters you can see in the name." : null;
}

/** What's wrong with a new share link's label, as the API checks it; null when it's fine. */
export function shareLinkLabelError(label: unknown): string | null {
  if (typeof label !== "string" || label.trim() === "") return "Say who the link is for.";
  if (label.length > SHARE_LINK_LABEL_MAX) return tooLong("Who it’s for", SHARE_LINK_LABEL_MAX);
  return CONTROL_CHARACTERS.test(label) ? "Use only characters you can see." : null;
}

/** What's wrong with a passcode, as the API checks it; null when it's fine. Kept exactly as typed. */
export function passcodeError(passcode: unknown): string | null {
  if (typeof passcode !== "string" || passcode.trim() === "") return "Choose a passcode, or press Suggest.";
  if (passcode.length < PASSCODE_MIN_LENGTH) return `Use at least ${PASSCODE_MIN_LENGTH} characters.`;
  if (passcode.length > PASSCODE_MAX_LENGTH) return tooLong("Passcode", PASSCODE_MAX_LENGTH);
  return CONTROL_CHARACTERS.test(passcode) ? "Use only characters you can see." : null;
}

/** True when there is nothing to fix. */
export function isValid(errors: FieldErrors) {
  return Object.keys(errors).length === 0;
}

/** One sentence for a screen reader or a toast: the first problem, and how many more there are. */
export function summarize(errors: FieldErrors) {
  const messages = Object.values(errors).filter(Boolean);
  if (messages.length <= 1) return messages[0] ?? "";
  return `${messages[0]} ${messages.length - 1} more ${messages.length === 2 ? "field needs" : "fields need"} fixing.`;
}
