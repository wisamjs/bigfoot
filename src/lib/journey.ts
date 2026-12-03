// The journey (GLOSSARY.md, docs/adr/0008). Nothing here reads the job seeker's own applications:
// a viewer only ever has this projection. The copy names the job seeker by first name and uses no
// pronouns.

import { calendarDaysBetween, parseDay, waitGroup, type ApplicationGroup, type InterviewCategory } from "@/lib/applications";
import { longMonth } from "@/lib/format";

export type JourneyInterview = {
  category: InterviewCategory;
  /** Interview title, as the job seeker wrote it. */
  title: string;
  /** ISO timestamp; null when the interview is Unscheduled (docs/adr/0009). */
  at: string | null;
  /** Derived by the API: the date is in the past. Never for an Unscheduled interview. */
  completed: boolean;
};

/** A journey interview known to have a date: a Scheduled one. */
export type ScheduledJourneyInterview = JourneyInterview & { at: string };

export type JourneyApplication = {
  company: string;
  /**
   * The same for each of the job seeker's applications to one company, Closed ones too, so a
   * viewer can count different companies without learning a Closed one's name.
   */
  company_number: number;
  title: string;
  /** ISO date, YYYY-MM-DD. */
  applied_on: string;
  /** Closed with an Offer; otherwise Active. */
  offer: boolean;
  /** Active with no upcoming interview, Scheduled or Unscheduled. */
  is_waiting: boolean;
  /** While waiting: an ISO timestamp (the last completed interview) or an ISO date (applied). */
  waiting_since: string | null;
  /** Ordered by date, then Unscheduled interviews in the order added. */
  interviews: JourneyInterview[];
};

/** A completed interview of a Closed application without an Offer: when, and its company's number. */
export type OtherCompletedInterview = { at: string; company_number: number };

export type Journey = {
  /** The job seeker's name; null for a share link made before Bigfoot stored it. */
  shared_by: string | null;
  /** ISO date of the job seeker's first application of any status; null with none. */
  first_applied_on: string | null;
  /** Active applications and Offers, oldest applied first. */
  applications: JourneyApplication[];
  /**
   * Oldest first: each completed interview of the other Closed applications, those without an
   * Offer. Only the interview counts use them; nothing else of those applications reaches a viewer.
   */
  other_completed_interviews: OtherCompletedInterview[];
};

/** What a share link's passcode page knows before the passcode: the API's status. */
export type ShareLinkStatus = { shared_by: string | null; expired: boolean; locked: boolean };

/** A share link's id: 10 URL-safe characters, as the API makes them. */
export const SHARE_LINK_ID_PATTERN = /^[A-Za-z0-9_-]{10}$/;

/** The first word of the job seeker's name, or null without one. */
export function firstName(sharedBy: string | null): string | null {
  const first = sharedBy?.trim().split(/\s+/)[0];
  return first || null;
}

/**
 * The viewer's words, worded around the job seeker's first name, or around "the person who sent
 * it" for a link made before Bigfoot stored names. No pronouns.
 */
export function viewerCopy(sharedBy: string | null) {
  const first = firstName(sharedBy);
  return {
    invitation: first ? `${first} shared a job search with you` : "A job search was shared with you",
    intro: first
      ? `Enter the passcode ${first} sent you to see upcoming interviews and how the search is going.`
      : "Enter the passcode you were sent to see upcoming interviews and how the search is going.",
    open: first ? `See ${first}’s progress` : "See the progress",
    askForPasscode: first ? `Don’t have it? Ask ${first} for the passcode.` : "Don’t have it? Ask the person who sent it for the passcode.",
    wrongPasscode: first
      ? `That passcode didn’t match. Check the message from ${first} and try again.`
      : "That passcode didn’t match. Check the message with the link and try again.",
    expired: first ? `Ask ${first} to renew it.` : "Ask the person who sent it to renew it.",
    heading: first ? `${first}’s journey` : "A shared journey",
    /** What the viewer's Home Screen names the journey. */
    appName: first ? `${first}’s Bigfoot` : "Bigfoot",
    footer: `${first ?? "The job seeker"} shared this view-only page with you. Notes and prep stay private.`,
  };
}

/** How far they've got's title, by first name, as the journey uses no pronouns. */
export function howFarTitle(sharedBy: string | null): string {
  const first = firstName(sharedBy);
  return first ? `How far ${first} has got` : "How far the search has got";
}

/** The locked passcode page's message, the same whoever shared the link. */
export const LOCKED_MESSAGE = "Too many tries. Try again in 15 minutes.";

/**
 * A group of Where things stand, named as the applications list's groups so both take their pill's
 * colour from one map (GROUP_TONE): "scheduled" is the journey's Interviewing. Closed ones never reach a viewer.
 */
export type JourneyGroup = {
  id: Exclude<ApplicationGroup["id"], "closed">;
  applications: JourneyApplication[];
};

/** Whether a journey interview is Scheduled: it has a date and time. */
export function isScheduledJourneyInterview(interview: JourneyInterview): interview is ScheduledJourneyInterview {
  return interview.at !== null;
}

/** Whether an Active application has a Scheduled interview still ahead. */
function hasScheduledAhead(app: JourneyApplication): boolean {
  return app.interviews.some((i) => !i.completed && isScheduledJourneyInterview(i));
}

/**
 * Where things stand's order, furthest along first, as the applications list's progress. Each
 * row's pill names its group, so the groups have no headings of their own. Empty groups are left out.
 */
export function journeyGroups(apps: JourneyApplication[]): JourneyGroup[] {
  const open = apps.filter((a) => !a.offer);
  const groups: JourneyGroup[] = [
    { id: "offer", applications: apps.filter((a) => a.offer) },
    { id: "scheduled", applications: open.filter((a) => !a.is_waiting && hasScheduledAhead(a)) },
    { id: "unscheduled", applications: open.filter((a) => !a.is_waiting && !hasScheduledAhead(a)) },
    { id: "waiting", applications: open.filter((a) => waitGroup(a) === "waiting") },
    { id: "applied", applications: open.filter((a) => waitGroup(a) === "applied") },
  ];
  return groups.filter((g) => g.applications.length > 0);
}

export type DatedJourneyInterview = { application: JourneyApplication; interview: ScheduledJourneyInterview };

/**
 * Every Scheduled interview of the journey, past and upcoming, by date. Unscheduled ones have no
 * date, so they stay off the calendar, the counts, and the Next interview.
 */
export function journeyInterviews(apps: JourneyApplication[]): DatedJourneyInterview[] {
  return apps
    .flatMap((application) => application.interviews.filter(isScheduledJourneyInterview).map((interview) => ({ application, interview })))
    .toSorted((a, b) => a.interview.at.localeCompare(b.interview.at));
}

/** Upcoming interviews of Active applications, soonest first: an Offer's search there is over. */
export function upcomingJourneyInterviews(apps: JourneyApplication[], now: Date): DatedJourneyInterview[] {
  return journeyInterviews(apps.filter((a) => !a.offer)).filter(({ interview }) => new Date(interview.at) > now);
}

/** How far ahead the journey counts upcoming interviews, in days. */
const UPCOMING_DAYS = 14;

export type JourneyCount = { id: "offers" | "upcoming" | "completed" | "waiting"; value: number; label: string };

/**
 * The four counts over the journey, in the viewer's time zone: Offers to decide, interviews in the
 * next 2 weeks, interviews completed this month (the other Closed applications' too) and
 * applications waiting to hear back.
 */
export function journeyCounts(
  { applications: apps, other_completed_interviews }: Pick<Journey, "applications" | "other_completed_interviews">,
  now: Date,
): JourneyCount[] {
  const until = now.getTime() + UPCOMING_DAYS * 24 * 60 * 60 * 1000;
  const upcoming = upcomingJourneyInterviews(apps, now).filter(({ interview }) => new Date(interview.at).getTime() <= until);
  const completed = completedInterviews({ applications: apps, other_completed_interviews }, now).filter(
    ({ at }) => at.getFullYear() === now.getFullYear() && at.getMonth() === now.getMonth(),
  );
  const offers = apps.filter((a) => a.offer).length;
  const waiting = apps.filter((a) => !a.offer && a.is_waiting).length;
  const weeks = UPCOMING_DAYS / 7;
  return [
    { id: "offers", value: offers, label: offers === 1 ? "Offer to decide" : "Offers to decide" },
    {
      id: "upcoming",
      value: upcoming.length,
      label: `${upcoming.length === 1 ? "Interview" : "Interviews"} in the next ${weeks} weeks`,
    },
    {
      id: "completed",
      value: completed.length,
      label: `${completed.length === 1 ? "Interview" : "Interviews"} completed this month`,
    },
    { id: "waiting", value: waiting, label: "waiting to hear back" },
  ];
}

/** Days since Waiting since, in the viewer's time zone. */
export function waitingDays(app: Pick<JourneyApplication, "waiting_since">, now: Date): number | null {
  return app.waiting_since ? calendarDaysBetween(parseDay(app.waiting_since), now) : null;
}

/**
 * Every interview of the journey that has happened by `now`, Active applications', Offers', and
 * the other Closed applications', with its company's number, oldest first.
 */
function completedInterviews(
  { applications: apps, other_completed_interviews }: Pick<Journey, "applications" | "other_completed_interviews">,
  now: Date,
): { at: Date; company: number }[] {
  return [
    ...journeyInterviews(apps).map(({ application, interview }) => ({ at: interview.at, company_number: application.company_number })),
    ...other_completed_interviews,
  ]
    .map(({ at, company_number }) => ({ at: new Date(at), company: company_number }))
    .filter(({ at }) => at <= now)
    .toSorted((a, b) => a.at.getTime() - b.at.getTime());
}

/** How many months Interviews each month shows at most, this one included. */
const MONTHS_SHOWN = 6;

export type JourneyMonth = { start: Date; count: number; current: boolean };

export type InterviewsByMonth = {
  months: JourneyMonth[];
  /** The interviews and different companies over the months shown. */
  interviews: number;
  companies: number;
  /** "23 interviews with 12 companies since September". */
  line: string;
};

/**
 * Interviews each month (GLOSSARY.md, journey): completed interviews of every application, Active
 * or Closed, per month in the viewer's time zone, from the month of the first application, at most
 * the last 6, this month last. Null with none completed in those months.
 */
export function interviewsByMonth(
  journey: Pick<Journey, "first_applied_on" | "applications" | "other_completed_interviews">,
  now: Date,
): InterviewsByMonth | null {
  if (journey.first_applied_on === null) return null;
  const first = parseDay(journey.first_applied_on);
  const firstMonth = new Date(first.getFullYear(), first.getMonth(), 1);
  const earliest = new Date(now.getFullYear(), now.getMonth() - (MONTHS_SHOWN - 1), 1);
  const start = firstMonth > earliest ? firstMonth : earliest;
  const count = (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth() + 1;
  const shown = completedInterviews(journey, now).filter(({ at }) => at >= start);
  if (shown.length === 0) return null;
  const months = Array.from({ length: count }, (_, i): JourneyMonth => {
    const from = new Date(start.getFullYear(), start.getMonth() + i, 1);
    const until = new Date(start.getFullYear(), start.getMonth() + i + 1, 1);
    return { start: from, count: shown.filter(({ at }) => at >= from && at < until).length, current: i === count - 1 };
  });
  const companies = new Set(shown.map(({ company }) => company)).size;
  return {
    months,
    interviews: shown.length,
    companies,
    line: `${shown.length} ${shown.length === 1 ? "interview" : "interviews"} with ${companies} ${companies === 1 ? "company" : "companies"} since ${longMonth(start)}`,
  };
}

export type RoundReached = { application: JourneyApplication; round: number };

/**
 * How far they've got (GLOSSARY.md, journey): each Active application with a completed interview,
 * and the round it has reached, its completed interviews; furthest first, then company A to Z.
 */
export function roundsReached(apps: JourneyApplication[]): RoundReached[] {
  return apps
    .filter((a) => !a.offer)
    .map((application) => ({ application, round: application.interviews.filter((i) => i.completed).length }))
    .filter(({ round }) => round > 0)
    .toSorted((a, b) => b.round - a.round || a.application.company.localeCompare(b.application.company));
}
