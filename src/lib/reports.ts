// Reports (GLOSSARY.md): how the job seeker's search is going over a period, worked out each time
// from the applications, never stored. Days are the viewer's, so call these in the browser.
import { dayKey, weekOf } from "@/lib/calendar";
import {
  applicationProgress,
  byInterviewOrder,
  calendarDaysBetween,
  CAUSES,
  CAUSE_OPTIONS,
  categoryLabel,
  INTERVIEW_CATEGORIES,
  lastCompletedInterview,
  parseDay,
  PROGRESS_VALUES,
  roundNumber,
  waitGroup,
  type Application,
  type Ghosted,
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
  /** Sent applications too new to count as not heard back yet, left out of heard back's share. */
  tooNew: number;
  /** Scheduled interviews of Active applications in the next `AHEAD_DAYS` days. */
  interviewsAhead: number;
  offers: { company: string; rounds: number }[];
};

/** A week's applications sent: `count` in all, of them `heardBack` and `tooNew`; the rest had no reply. */
export type Week = { start: Date; label: string; count: number; heardBack: number; tooNew: number; current: boolean };
export type Bar = { label: string; value: number };

/** A step of how far applications get: its applications, and its share of the step before (null for Applied, or after a step of none). */
export type Step = { id: "applied" | "heard-back" | "round-1" | "round-2" | "round-3" | "offer"; value: number; share: number | null };

/** Every application with one no-offer cause, at least `LATE_CAUSE_NEEDED` of them, reached round 3 or later. */
export type LateCause = { cause: Cause; count: number };

export type Funnel = { steps: Step[]; lateCause: LateCause | null };

/** An interview category's passed and known (passed or not passed) completed interviews, all time. */
export type PassRate = { category: InterviewCategory; passed: number; known: number };

export type PassRates = {
  /** Categories with at least `PASS_RATE_NEEDED` known interviews, highest rate first. */
  rows: PassRate[];
  /** Categories with completed interviews but too few known ones to tell. */
  tooFew: InterviewCategory[];
  /** The lowest-rate row's category, when another row's rate is higher. */
  lowest: InterviewCategory | null;
  /** The latest takeaway for next time from a completed interview in the lowest category. */
  takeaway: string | null;
};
export type Reply = { company: string; days: number };
export type Standing = { id: string; label: string; progress: (typeof PROGRESS_VALUES)[number]; count: number };
export type RepeatedTakeaway = { text: string; times: number; category: InterviewCategory; company: string };

export type Reports = {
  period: ReportPeriod;
  totals: Totals;
  weeks: Week[];
  /** All time, whatever the period. */
  funnel: Funnel;
  replies: Reply[];
  /** Applications in the period with no answer yet, Active, and their days since applying, longest first. */
  waitingOnReply: Reply[];
  /** All time, whatever the period. */
  passRates: PassRates;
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
  const tooNew = tooNewToCount(usualWait(applications), today);
  return {
    period,
    totals: totals(applications, sent, tooNew, period, today),
    weeks: weeks(applications, tooNew, period, today),
    funnel: funnel(applications),
    replies: replies(sent),
    waitingOnReply: waitingOnReply(sent, today),
    passRates: passRates(applications),
    standings: standings(sent),
    takeaways: repeatedTakeaways(interviews),
  };
}

type Completed = { app: Application; interview: Interview };

/**
 * Too new to count: an Active application that hasn't heard back, applied fewer days ago than the
 * usual wait for a first reply, so it isn't counted as not heard back yet.
 */
function tooNewToCount(usual: UsualWait, today: Date): (app: Application) => boolean {
  return (app) => app.status === "active" && !heardBack(app) && daysSince(app.applied_on, today) < usual.firstReply;
}

/** How far ahead Interviews ahead looks, in days. */
export const AHEAD_DAYS = 14;

function totals(
  applications: Application[],
  sent: Application[],
  tooNew: (app: Application) => boolean,
  period: ReportPeriod,
  today: Date,
): Totals {
  const ahead = { from: dayKey(today), to: daysBefore(today, -AHEAD_DAYS) };
  return {
    sent: sent.length,
    change:
      period === "all" ? null : sent.length - applications.filter((app) => inRange(app.applied_on, previousRange(period, today))).length,
    heardBack: sent.filter(heardBack).length,
    tooNew: sent.filter(tooNew).length,
    interviewsAhead: applications
      .filter((app) => app.status === "active")
      .flatMap((app) => app.interviews)
      .filter((i) => !i.completed && i.at !== null && inRange(dayOf(i.at), ahead)).length,
    offers: offers(sent).map((app) => ({ company: app.company, rounds: completedInterviews(app).length })),
  };
}

function previousRange(period: "30d" | "90d", today: Date): Range {
  const days = PERIOD_DAYS[period];
  return { from: daysBefore(today, 2 * days - 1), to: daysBefore(today, days) };
}

/** Applications sent each week, Monday first, oldest first, ending with this week. */
function weeks(applications: Application[], tooNew: (app: Application) => boolean, period: ReportPeriod, today: Date): Week[] {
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
    const sent = applications.filter((app) => inRange(app.applied_on, range));
    return {
      start: days[0].date,
      label: current ? "Now" : shortDay(days[0].date),
      count: sent.length,
      heardBack: sent.filter(heardBack).length,
      tooNew: sent.filter(tooNew).length,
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

/** Late-outcome sentence: at least this many applications with one cause. */
const LATE_CAUSE_NEEDED = 3;
/** Round 3 or later: this many completed interviews. */
const LATE_ROUND = 3;

/**
 * How far every application got, all time: applied, heard back, reached round 1, 2, and 3 or later
 * (its completed interviews, as round numbers count), and Offer, each with its share of the step before.
 */
function funnel(applications: Application[]): Funnel {
  const reached = (rounds: number) => applications.filter((app) => completedInterviews(app).length >= rounds).length;
  const values: [Step["id"], number][] = [
    ["applied", applications.length],
    ["heard-back", applications.filter(heardBack).length],
    ["round-1", reached(1)],
    ["round-2", reached(2)],
    ["round-3", reached(LATE_ROUND)],
    ["offer", applications.filter((app) => app.outcome === "offer").length],
  ];
  const steps = values.map(([id, value], i): Step => {
    const before = values[i - 1]?.[1] ?? 0;
    return { id, value, share: before === 0 ? null : Math.round((value / before) * 100) };
  });
  return { steps, lateCause: lateCause(applications) };
}

/**
 * The no-offer cause whose every application, at least 3 of them, reached round 3 or later; the
 * one with most when two do.
 */
function lateCause(applications: Application[]): LateCause | null {
  const byCause = Map.groupBy(
    applications.filter((app) => app.outcome === "no_offer" && app.cause !== null),
    (app) => app.cause!,
  );
  return (
    [...byCause]
      .filter(([, apps]) => apps.length >= LATE_CAUSE_NEEDED && apps.every((app) => completedInterviews(app).length >= LATE_ROUND))
      .map(([cause, apps]) => ({ cause, count: apps.length }))
      .toSorted((a, b) => b.count - a.count || CAUSES.indexOf(a.cause) - CAUSES.indexOf(b.cause))[0] ?? null
  );
}

/** The step with the lowest share of the step before: the first of a tie; null when none has a share. */
export function weakestStep(steps: Step[]): Step | null {
  return steps.reduce<Step | null>((low, step) => (step.share !== null && (low === null || step.share < low.share!) ? step : low), null);
}

/** A cause's label, for the late-outcome sentence. */
export function causeLabel(cause: Cause): string {
  return CAUSE_OPTIONS[cause].label;
}

/** Days from applying to the first reply, for every heard-back application whose first reply is known. Shortest first. */
function replies(sent: Application[]): Reply[] {
  return sent
    .flatMap((app) => {
      const days = daysToFirstReply(app);
      return days === null ? [] : [{ company: app.company, days }];
    })
    .toSorted((a, b) => a.days - b.days || a.company.localeCompare(b.company));
}

/**
 * Days from applying to the first reply of a heard-back application: its first interview added, or
 * its closed date when it closed without one. Interviews added after their own date (entered in
 * bulk) are left out, as their added date isn't when the company replied; null when none is left.
 */
function daysToFirstReply(app: Application): number | null {
  if (!heardBack(app)) return null;
  const replied =
    app.interviews.length === 0
      ? app.closed_on
      : (app.interviews
          .filter((i) => i.created_at && !(i.at !== null && Date.parse(i.created_at) > Date.parse(i.at)))
          .map((i) => i.created_at)
          .toSorted()[0] ?? null);
  return replied === null ? null : Math.max(0, calendarDaysBetween(parseDay(app.applied_on), parseDay(dayOf(replied))));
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

/**
 * Passed (GLOSSARY.md): true, false, or null when unknown. A Withdrawn application says nothing of
 * how its last interview went, and Abandoned and upcoming interviews are never completed.
 */
export function passed(app: Application, interview: Interview): boolean | null {
  const completed = completedInterviews(app).toSorted(byInterviewOrder);
  const index = completed.findIndex((i) => i.id === interview.id);
  if (index === -1) return null;
  if (index < completed.length - 1 || app.outcome === "offer") return true;
  return app.outcome === "no_offer" && app.cause !== "withdrawn" ? false : null;
}

/** A pass rate needs this many passed or not-passed interviews in its category. */
const PASS_RATE_NEEDED = 3;

/** How often each interview category is passed, all time, and the latest takeaway for the lowest. */
function passRates(applications: Application[]): PassRates {
  const done = applications.flatMap((app) => completedInterviews(app).map((interview) => ({ app, interview })));
  const rates = INTERVIEW_CATEGORIES.flatMap((category): PassRate[] => {
    const results = done.filter(({ interview }) => interview.category === category).map(({ app, interview }) => passed(app, interview));
    return results.length === 0
      ? []
      : [{ category, passed: results.filter((r) => r === true).length, known: results.filter((r) => r !== null).length }];
  });
  const rate = ({ passed, known }: PassRate) => passed / known;
  const rows = rates.filter(({ known }) => known >= PASS_RATE_NEEDED).toSorted((a, b) => rate(b) - rate(a));
  const [first, last] = [rows.at(0), rows.at(-1)];
  const lowest = first && last && rate(last) < rate(first) ? last.category : null;
  const takeaway = done.filter(({ interview }) => interview.category === lowest && interview.takeaway?.trim()).toSorted(latestFirst)[0];
  return {
    rows,
    tooFew: rates.filter(({ known }) => known < PASS_RATE_NEEDED).map(({ category }) => category),
    lowest,
    takeaway: takeaway ? takeaway.interview.takeaway!.trim() : null,
  };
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

/** Until this many applications have heard back, the usual wait for a first reply is `FIRST_REPLY_FALLBACK` days. */
const FIRST_REPLIES_NEEDED = 5;
const FIRST_REPLY_FALLBACK = 14;
/** Fewer gaps between rounds than this, and no application is Gone quiet. */
const ROUND_GAPS_NEEDED = 3;

/**
 * Usual wait (GLOSSARY.md), from all the applications: `firstReply` is 14 days until `fromHistory`
 * (5 heard back); `betweenRounds` is null with fewer than 3 gaps between rounds.
 */
export type UsualWait = { firstReply: number; fromHistory: boolean; betweenRounds: number | null };

export function usualWait(applications: Application[]): UsualWait {
  const replies = applications.flatMap((app) => daysToFirstReply(app) ?? []).toSorted((a, b) => a - b);
  const fromHistory = replies.length >= FIRST_REPLIES_NEEDED;
  const gaps = applications.flatMap(roundGaps).toSorted((a, b) => a - b);
  return {
    // The nearest-rank 90th percentile: the smallest wait that 9 in 10 replies came within.
    firstReply: fromHistory ? replies[Math.ceil(replies.length * 0.9) - 1] : FIRST_REPLY_FALLBACK,
    fromHistory,
    betweenRounds: gaps.length >= ROUND_GAPS_NEEDED ? gaps[Math.floor((gaps.length - 1) / 2)] : null,
  };
}

/** Days between each Completed interview of an application and the next. */
function roundGaps(app: Application): number[] {
  const days = completedInterviews(app)
    .toSorted(byInterviewOrder)
    .map((i) => parseDay(i.at!));
  return days.slice(1).map((day, i) => calendarDaysBetween(days[i], day));
}

/** Days from `since` (a date or a timestamp) to `today`, never below zero. */
function daysSince(since: string, today: Date): number {
  return Math.max(0, calendarDaysBetween(parseDay(since), today));
}

/**
 * Ghosted (GLOSSARY.md): Applied, with no interviews yet, for longer than the usual wait for a first
 * reply. Worked out, never stored; it stays Active.
 */
export function isGhosted(app: Application, usual: UsualWait, today: Date): boolean {
  return waitGroup(app) === "applied" && daysSince(app.applied_on, today) > usual.firstReply;
}

/** A Ghosted application's days since applying, for its page; null for one that isn't Ghosted. */
export function ghostedDays(app: Application, usual: UsualWait, today: Date): number | null {
  return isGhosted(app, usual, today) ? daysSince(app.applied_on, today) : null;
}

/** Which of `applications` are Ghosted on `today`, for the applications list and its counts. */
export function ghostedIn(applications: Application[], today: Date): Ghosted {
  const usual = usualWait(applications);
  return (app) => isGhosted(app, usual, today);
}

/**
 * One row of the Needs a nudge card: a Ghosted application and its days since applying, or a Gone
 * quiet one, its days since its last Completed interview, that interview's round, and the usual
 * gap between rounds.
 */
export type Nudge =
  | { kind: "ghosted"; application: Application; days: number }
  | { kind: "gone-quiet"; application: Application; days: number; round: number; usually: number };

export type NeedsNudge = { usual: UsualWait; nudges: Nudge[] };

/**
 * Needs a nudge (GLOSSARY.md): every Gone quiet application, then every Ghosted one, each longest
 * wait first. Gone quiet is Waiting for more than twice the usual gap between rounds.
 */
export function needsNudge(applications: Application[], today: Date): NeedsNudge {
  const usual = usualWait(applications);
  const usually = usual.betweenRounds;
  const goneQuiet = applications.flatMap((app): Nudge[] => {
    const last = lastCompletedInterview(app);
    if (usually === null || waitGroup(app) !== "waiting" || last === null) return [];
    const days = daysSince(app.waiting_since ?? last.at!, today);
    return days > 2 * usually ? [{ kind: "gone-quiet", application: app, days, round: roundNumber(app, last), usually }] : [];
  });
  const ghosted = applications
    .filter((app) => isGhosted(app, usual, today))
    .map((app): Nudge => ({ kind: "ghosted", application: app, days: daysSince(app.applied_on, today) }));
  const longestFirst = (a: Nudge, b: Nudge) => b.days - a.days || a.application.company.localeCompare(b.application.company);
  return { usual, nudges: [...goneQuiet.toSorted(longestFirst), ...ghosted.toSorted(longestFirst)] };
}
