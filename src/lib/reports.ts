// Reports (GLOSSARY.md): how the job seeker's search is going over a period, worked out each time
// from the applications, never stored. Days are the viewer's, so call these in the browser.
import { dayKey, weekOf } from "@/lib/calendar";
import {
  applicationProgress,
  calendarDaysBetween,
  CAUSES,
  categoryLabel,
  INTERVIEW_CATEGORIES,
  parseDay,
  PROGRESS_VALUES,
  type Application,
  type Cause,
  type Interview,
  type InterviewCategory,
} from "@/lib/applications";
import { shortDay } from "@/lib/format";

export const REPORT_PERIODS = ["30d", "90d", "all"] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

export const REPORT_PERIOD_LABELS: Record<ReportPeriod, string> = { "30d": "30 days", "90d": "90 days", all: "All time" };

/** A period named in the URL (`?period=30d`), or 90 days for anything else. */
export function parseReportPeriod(value: string | null | undefined): ReportPeriod {
  return REPORT_PERIODS.find((period) => period === value) ?? "90d";
}

const PERIOD_DAYS = { "30d": 30, "90d": 90 } as const;
const PERIOD_WEEKS = { "30d": 5, "90d": 12 } as const;

/** A count and its noun: "1 application", "3 applications". */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Days as a range of local YYYY-MM-DD keys, `from` included; null `from` is since the start. */
type Range = { from: string | null; to: string };

function daysBefore(today: Date, days: number): string {
  return dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - days));
}

function periodRange(period: ReportPeriod, today: Date): Range {
  return { from: period === "all" ? null : daysBefore(today, PERIOD_DAYS[period] - 1), to: dayKey(today) };
}

function inRange(key: string, { from, to }: Range): boolean {
  return (from === null || key >= from) && key <= to;
}

/** The local day of a date-only value or a timestamp. */
function dayOf(value: string): string {
  return value.length === 10 ? value : dayKey(new Date(value));
}

/** The causes that are the company's answer: they said no, or both sides did. */
const ANSWERING_CAUSES: ReadonlySet<Cause> = new Set(["rejected", "position_filled", "no_open_position", "not_the_right_fit"]);

/**
 * Heard back (GLOSSARY.md): the company has answered. It has an interview, or its cause is Rejected,
 * Position filled, No open position, or Not the right fit; No response, Withdrawn, and no cause don't count.
 */
export function heardBack(app: Application): boolean {
  return app.interviews.length > 0 || (app.status === "closed" && app.cause !== null && ANSWERING_CAUSES.has(app.cause));
}

function completedInterviews(app: Application): Interview[] {
  return app.interviews.filter((i) => i.completed && i.at !== null);
}

export type Totals = {
  sent: number;
  /** Sent minus the period before's; null for All time. */
  change: number | null;
  heardBack: number;
  interviews: number;
  /** How many applications the completed interviews span. */
  interviewedApplications: number;
  offers: { company: string; rounds: number }[];
};

export type Week = { start: Date; label: string; count: number; current: boolean };
export type Bar = { label: string; value: number };
export type Reply = { company: string; days: number };
export type Standing = { id: string; label: string; progress: (typeof PROGRESS_VALUES)[number]; count: number };
export type RepeatedTakeaway = { text: string; times: number; category: InterviewCategory; company: string };

export type Reports = {
  period: ReportPeriod;
  totals: Totals;
  weeks: Week[];
  funnel: Bar[];
  replies: Reply[];
  /** Applications in the period with no answer yet, Active, and their days since applying, longest first. */
  waitingOnReply: Reply[];
  categories: { category: InterviewCategory; count: number }[];
  standings: Standing[];
  takeaways: RepeatedTakeaway[];
};

/** Every card's numbers for `period`, counted to `today`. */
export function getReports(applications: Application[], period: ReportPeriod, today: Date): Reports {
  const range = periodRange(period, today);
  const sent = applications.filter((app) => inRange(app.applied_on, range));
  const interviews = applications.flatMap((app) =>
    completedInterviews(app)
      .filter((interview) => inRange(dayOf(interview.at!), range))
      .map((interview) => ({ app, interview })),
  );
  return {
    period,
    totals: totals(applications, sent, interviews, period, today),
    weeks: weeks(applications, period, today),
    funnel: funnel(sent),
    replies: replies(sent),
    waitingOnReply: waitingOnReply(sent, today),
    categories: categories(interviews.map(({ interview }) => interview)),
    standings: standings(sent),
    takeaways: repeatedTakeaways(interviews),
  };
}

type Completed = { app: Application; interview: Interview };

function totals(applications: Application[], sent: Application[], interviews: Completed[], period: ReportPeriod, today: Date): Totals {
  return {
    sent: sent.length,
    change:
      period === "all" ? null : sent.length - applications.filter((app) => inRange(app.applied_on, previousRange(period, today))).length,
    heardBack: sent.filter(heardBack).length,
    interviews: interviews.length,
    interviewedApplications: new Set(interviews.map(({ app }) => app.id)).size,
    offers: offers(sent).map((app) => ({ company: app.company, rounds: completedInterviews(app).length })),
  };
}

function previousRange(period: "30d" | "90d", today: Date): Range {
  const days = PERIOD_DAYS[period];
  return { from: daysBefore(today, 2 * days - 1), to: daysBefore(today, days) };
}

/** Applications sent each week, Monday first, oldest first, ending with this week. */
function weeks(applications: Application[], period: ReportPeriod, today: Date): Week[] {
  const thisWeek = weekOf(today)[0].date;
  const first = applications.reduce<string | null>((min, app) => (min === null || app.applied_on < min ? app.applied_on : min), null);
  const count =
    period === "all"
      ? first === null
        ? 1
        : Math.floor(calendarDaysBetween(weekOf(parseDay(first))[0].date, thisWeek) / 7) + 1
      : PERIOD_WEEKS[period];
  return Array.from({ length: count }, (_, i) => {
    const days = weekOf(new Date(thisWeek.getFullYear(), thisWeek.getMonth(), thisWeek.getDate() - 7 * (count - 1 - i)));
    const range = { from: days[0].key, to: days[6].key };
    const current = i === count - 1;
    return {
      start: days[0].date,
      label: current ? "Now" : shortDay(days[0].date),
      count: applications.filter((app) => inRange(app.applied_on, range)).length,
      current,
    };
  });
}

/** The busiest week, the latest of any tie; null when none had an application. */
export function busiestWeek(weeks: Week[]): Week | null {
  return weeks.reduce<Week | null>((best, week) => (week.count > 0 && week.count >= (best?.count ?? 0) ? week : best), null);
}

/**
 * The period's Offers: applications sent in it that ended in Offer, whenever they closed. The totals
 * and the funnel both count these, so they always agree.
 */
function offers(sent: Application[]): Application[] {
  return sent.filter((app) => app.outcome === "offer");
}

/** How far the applications sent in the period got, from applying to an Offer. */
function funnel(sent: Application[]): Bar[] {
  return [
    { label: "Applied", value: sent.length },
    { label: "Heard back", value: sent.filter(heardBack).length },
    { label: "Interviewed", value: sent.filter((app) => completedInterviews(app).length > 0).length },
    { label: "Offer", value: offers(sent).length },
  ];
}

/**
 * Days from applying to the first answer: the first interview added, or the closed date of one that
 * ended without an interview. Shortest first.
 */
function replies(sent: Application[]): Reply[] {
  return sent
    .filter(heardBack)
    .flatMap((app) => {
      const answered = firstAnswer(app);
      if (answered === null) return [];
      return [{ company: app.company, days: Math.max(0, calendarDaysBetween(parseDay(app.applied_on), parseDay(answered))) }];
    })
    .toSorted((a, b) => a.days - b.days || a.company.localeCompare(b.company));
}

function firstAnswer(app: Application): string | null {
  const added = app.interviews
    .map((i) => i.created_at)
    .filter(Boolean)
    .toSorted()[0];
  return added ?? app.closed_on;
}

function waitingOnReply(sent: Application[], today: Date): Reply[] {
  return sent
    .filter((app) => app.status === "active" && !heardBack(app))
    .map((app) => ({ company: app.company, days: Math.max(0, calendarDaysBetween(parseDay(app.applied_on), today)) }))
    .toSorted((a, b) => b.days - a.days || a.company.localeCompare(b.company));
}

/** The middle of the reply days, the lower middle of an even count; null with none. */
export function middleDays(replies: Reply[]): number | null {
  if (replies.length === 0) return null;
  return replies[Math.floor((replies.length - 1) / 2)].days;
}

/** Completed interviews per category, most first, then in the categories' order; none left out at zero. */
function categories(interviews: Interview[]): Reports["categories"] {
  return INTERVIEW_CATEGORIES.map((category) => ({ category, count: interviews.filter((i) => i.category === category).length }))
    .filter(({ count }) => count > 0)
    .toSorted((a, b) => b.count - a.count);
}

/** Where every application sent in the period stands: one row per progress, a Closed one per cause, in order of progress. */
function standings(sent: Application[]): Standing[] {
  const rows = new Map<string, Standing>();
  for (const app of sent) {
    const progress = applicationProgress(app);
    const id = progress.id === "closed" ? `closed-${app.cause ?? "none"}` : progress.id;
    const row = rows.get(id) ?? { id, label: progress.label, progress: progress.id, count: 0 };
    rows.set(id, { ...row, count: row.count + 1 });
  }
  return [...rows.values()].toSorted((a, b) => standingOrder(a) - standingOrder(b));
}

function standingOrder({ id, progress }: Standing): number {
  const cause = CAUSES.findIndex((c) => `closed-${c}` === id);
  return PROGRESS_VALUES.indexOf(progress) * 10 + (cause === -1 ? 9 : cause);
}

const TAKEAWAYS_SHOWN = 3;

/**
 * Takeaways for next time written on more than one completed interview of the period, matched on
 * trimmed, case-insensitive text: most often first, then the latest. Each names its latest interview.
 */
function repeatedTakeaways(interviews: Completed[]): RepeatedTakeaway[] {
  const groups = new Map<string, Completed[]>();
  for (const done of interviews) {
    const text = done.interview.takeaway?.trim();
    if (!text) continue;
    const key = text.toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), done]);
  }
  return [...groups.values()]
    .filter((group) => group.length > 1)
    .map((group) => ({ times: group.length, latest: group.toSorted(latestFirst)[0] }))
    .toSorted((a, b) => b.times - a.times || latestFirst(a.latest, b.latest))
    .slice(0, TAKEAWAYS_SHOWN)
    .map(({ times, latest: { app, interview } }) => ({
      text: interview.takeaway!.trim(),
      times,
      category: interview.category,
      company: app.company,
    }));
}

function latestFirst(a: Completed, b: Completed): number {
  return b.interview.at!.localeCompare(a.interview.at!);
}

/** Where a repeated takeaway was last written: its interview category and company. */
export function takeawaySource({ category, company }: Pick<RepeatedTakeaway, "category" | "company">): string {
  return `${categoryLabel(category)}, ${company}`;
}
