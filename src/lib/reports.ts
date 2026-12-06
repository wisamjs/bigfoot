// Reports (GLOSSARY.md): what to do this week, how the job seeker's search is going, and what's
// working, worked out each time from the applications, never stored. Days are the viewer's, so call these in the browser.
import { dayKey, weekOf } from "@/lib/calendar";
import {
  byInterviewOrder,
  calendarDaysBetween,
  CAUSES,
  CAUSE_OPTIONS,
  closedLabel,
  INTERVIEW_CATEGORIES,
  isScheduled,
  lastCompletedInterview,
  nextInterview,
  parseDay,
  roundNumber,
  waitGroup,
  type Application,
  type ScheduledInterview,
  type Ghosted,
  type Cause,
  type Interview,
  type InterviewCategory,
} from "@/lib/applications";
import { DATE_TBD, shortDay } from "@/lib/format";

export const REPORT_PERIODS = ["30d", "90d", "all"] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

export const REPORT_PERIOD_LABELS: Record<ReportPeriod, string> = { "30d": "30 days", "90d": "90 days", all: "All time" };

/** A period named in the URL (`?period=30d`), or 90 days for anything else. */
export function parseReportPeriod(value: string | null | undefined): ReportPeriod {
  return REPORT_PERIODS.find((period) => period === value) ?? "90d";
}

/** Reports' tabs: what to do this week, how the search is going, and what's working. */
export const REPORT_TABS = ["now", "progress", "improve"] as const;
export type ReportTab = (typeof REPORT_TABS)[number];

/** A tab named in the URL (`?tab=progress`), or Now for anything else. */
export function parseReportTab(value: string | null | undefined): ReportTab {
  return REPORT_TABS.find((tab) => tab === value) ?? "now";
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

export type Reports = {
  period: ReportPeriod;
  totals: Totals;
  weeks: Week[];
  /** All time, whatever the period. */
  funnel: Funnel;
  /** All time, whatever the period. */
  passRates: PassRates;
};

/** Every card's numbers for `period`, counted to `today`. */
export function getReports(applications: Application[], period: ReportPeriod, today: Date): Reports {
  const range = periodRange(period, today);
  const sent = applications.filter((app) => inRange(app.applied_on, range));
  const tooNew = tooNewToCount(usualWait(applications), today);
  return {
    period,
    totals: totals(applications, sent, tooNew, period, today),
    weeks: weeks(applications, tooNew, period, today),
    funnel: funnel(applications),
    passRates: passRates(applications),
  };
}

type Completed = { app: Application; interview: Interview };

/** Every completed interview, with its application. */
function allCompleted(applications: Application[]): Completed[] {
  return applications.flatMap((app) => completedInterviews(app).map((interview) => ({ app, interview })));
}

/**
 * Too new to count: an Active application that hasn't heard back, applied fewer days ago than the
 * usual wait for a first reply, so it isn't counted as not heard back yet.
 */
export function tooNewToCount(usual: UsualWait, today: Date): (app: Application) => boolean {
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
      .filter((i): i is ScheduledInterview => !i.completed && isScheduled(i))
      .filter((i) => inRange(dayOf(i.at), ahead)).length,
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
 * The latest round an application landed: the highest round number of its completed and Cancelled
 * interviews (docs/adr/0014). A Cancelled round was booked, so the job seeker got that far.
 */
function roundsReached(app: Application): number {
  return app.interviews
    .toSorted(byInterviewOrder)
    .reduce((latest, interview, i) => (interview.completed || interview.cancelled ? i + 1 : latest), 0);
}

/**
 * How far every application got, all time: applied, heard back, reached round 1, 2, and 3 or later
 * (roundsReached), and Offer, each with its share of the step before.
 */
function funnel(applications: Application[]): Funnel {
  const reached = (rounds: number) => applications.filter((app) => roundsReached(app) >= rounds).length;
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
      .filter(([, apps]) => apps.length >= LATE_CAUSE_NEEDED && apps.every((app) => roundsReached(app) >= LATE_ROUND))
      .map(([cause, apps]) => ({ cause, count: apps.length }))
      .toSorted((a, b) => b.count - a.count || CAUSES.indexOf(a.cause) - CAUSES.indexOf(b.cause))[0] ?? null
  );
}

/** A funnel step the job seeker can fall short at: every one but Offer, which is the goal, not a step. */
export type WeakStep = Step & { id: Exclude<Step["id"], "offer"> };

/**
 * The step with the lowest share of the step before, Offer left out: the first of a tie; null when
 * none has a share.
 */
export function weakestStep(steps: Step[]): WeakStep | null {
  return steps
    .filter((step): step is WeakStep => step.id !== "offer")
    .reduce<WeakStep | null>((low, step) => (step.share !== null && (low === null || step.share < low.share!) ? step : low), null);
}

/** A cause's label, for the late-outcome sentence. */
export function causeLabel(cause: Cause): string {
  return CAUSE_OPTIONS[cause].label;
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

/**
 * Passed (GLOSSARY.md): true, false, or null when unknown. A later completed or Cancelled round
 * means it was passed, however the application closed; otherwise a Withdrawn application says
 * nothing of how it went. Only a completed interview has a result.
 */
export function passed(app: Application, interview: Interview): boolean | null {
  const rounds = app.interviews.toSorted(byInterviewOrder);
  const index = rounds.findIndex((i) => i.id === interview.id);
  if (index === -1 || !rounds[index].completed) return null;
  if (rounds.slice(index + 1).some((i) => i.completed || i.cancelled) || app.outcome === "offer") return true;
  return app.outcome === "no_offer" && app.cause !== "withdrawn" ? false : null;
}

/** A pass rate needs this many passed or not-passed interviews in its category. */
const PASS_RATE_NEEDED = 3;

/** How often each interview category is passed, all time, and the latest takeaway for the lowest. */
function passRates(applications: Application[]): PassRates {
  const done = allCompleted(applications);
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

/** An interview category's pass rate, all time, when it has enough passed or not-passed interviews to tell. */
export function categoryPassRate(applications: Application[], category: InterviewCategory): PassRate | null {
  return passRates(applications).rows.find((row) => row.category === category) ?? null;
}

function latestFirst(a: Completed, b: Completed): number {
  return b.interview.at!.localeCompare(a.interview.at!);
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
export type NeedsNudgeRow =
  | { kind: "ghosted"; application: Application; days: number }
  | { kind: "gone-quiet"; application: Application; days: number; round: number; usually: number };

export type NeedsNudge = { usual: UsualWait; nudges: NeedsNudgeRow[] };

/**
 * Needs a nudge (GLOSSARY.md): every Gone quiet application, then every Ghosted one, each longest
 * wait first. Gone quiet is Waiting for more than twice the usual gap between rounds.
 */
export function needsNudge(applications: Application[], today: Date): NeedsNudge {
  const usual = usualWait(applications);
  const goneQuiet = applications.flatMap((app): NeedsNudgeRow[] => {
    const quiet = goneQuietFor(app, usual, today);
    return quiet === null ? [] : [{ kind: "gone-quiet", application: app, ...quiet }];
  });
  const ghosted = applications
    .filter((app) => isGhosted(app, usual, today))
    .map((app): NeedsNudgeRow => ({ kind: "ghosted", application: app, days: daysSince(app.applied_on, today) }));
  const longestFirst = (a: NeedsNudgeRow, b: NeedsNudgeRow) =>
    b.days - a.days || a.application.company.localeCompare(b.application.company);
  return { usual, nudges: [...goneQuiet.toSorted(longestFirst), ...ghosted.toSorted(longestFirst)] };
}

/** A Waiting application's days since its last Completed interview, and that interview's round; null for any other. */
function waitingSince(app: Application, today: Date): { days: number; round: number } | null {
  const last = lastCompletedInterview(app);
  if (waitGroup(app) !== "waiting" || last === null) return null;
  return { days: daysSince(app.waiting_since ?? last.at!, today), round: roundNumber(app, last) };
}

/**
 * Gone quiet (GLOSSARY.md): Waiting for more than twice the usual gap between rounds. Its days
 * since its last Completed interview, that interview's round, and the usual gap; null when it isn't.
 */
function goneQuietFor(app: Application, usual: UsualWait, today: Date): { days: number; round: number; usually: number } | null {
  const usually = usual.betweenRounds;
  const waiting = waitingSince(app, today);
  return usually !== null && waiting !== null && waiting.days > 2 * usually ? { ...waiting, usually } : null;
}

/** How far an Active application has got: heard back, then round 1, 2, and 3 or later, by its Completed interviews. */
export const FORECAST_POINTS = ["heard-back", "round-1", "round-2", "round-3"] as const;
export type ForecastPoint = (typeof FORECAST_POINTS)[number];

/** The Completed interviews each point needs; heard back needs only an answer. */
const POINT_ROUNDS: Record<ForecastPoint, number> = { "heard-back": 0, "round-1": 1, "round-2": 2, "round-3": LATE_ROUND };

/** The furthest point an application has reached; null when it hasn't heard back. */
function pointOf(app: Application): ForecastPoint | null {
  const rounds = Math.min(completedInterviews(app).length, LATE_ROUND);
  return rounds > 0 ? FORECAST_POINTS[rounds] : heardBack(app) ? "heard-back" : null;
}

function reached(app: Application, point: ForecastPoint): boolean {
  return point === "heard-back" ? heardBack(app) : completedInterviews(app).length >= POINT_ROUNDS[point];
}

/** A point's chance needs this many Closed applications, Withdrawn ones left out, that reached it. */
const CHANCE_NEEDED = 3;
/** The weekly target spreads one Offer's applications over this many weeks. */
const TARGET_WEEKS = 4;

/** An Active application in the offer forecast, with its chance of an Offer (0 to 1). */
export type Chance = { application: Application; point: ForecastPoint; chance: number };

/**
 * Weekly target (GLOSSARY.md): `perOffer` is the applications sent, too new to count left out, per
 * Offer; `weekly` spreads them over 4 weeks; `sent` is this week's, Monday first.
 */
export type WeeklyTarget = { perOffer: number; weekly: number; sent: number };

export type OfferForecast = {
  /** Highest chance first. */
  chances: Chance[];
  /** Applications at a point too few Closed applications reached to tell, left out of `atLeastOne`. */
  tooEarly: Application[];
  /** The chance (0 to 1) that the counted applications lead to at least one Offer: 1 minus the product of each one's chance of none. */
  atLeastOne: number;
  target: WeeklyTarget;
};

/**
 * Offer forecast (GLOSSARY.md): each Active application that has heard back gets the share of the
 * job seeker's Closed applications, Withdrawn ones left out, that reached the same point and ended
 * in an Offer. Null until they have an Offer, as there is nothing to go on.
 */
export function offerForecast(applications: Application[], today: Date): OfferForecast | null {
  const offers = applications.filter((app) => app.outcome === "offer").length;
  if (offers === 0) return null;
  const closed = forecastHistory(applications);
  const chanceAt = new Map(
    FORECAST_POINTS.map((point) => {
      const history = pointHistory(closed, point);
      return [point, history === null ? null : history.offers / history.reached];
    }),
  );
  const chances: Chance[] = [];
  const tooEarly: Application[] = [];
  for (const app of applications.filter((app) => app.status === "active")) {
    const point = pointOf(app);
    if (point === null) continue;
    const chance = chanceAt.get(point) ?? null;
    if (chance === null) tooEarly.push(app);
    else chances.push({ application: app, point, chance });
  }
  return {
    chances: chances.toSorted((a, b) => b.chance - a.chance || a.application.company.localeCompare(b.application.company)),
    tooEarly: tooEarly.toSorted((a, b) => a.company.localeCompare(b.company)),
    atLeastOne: 1 - chances.reduce((none, { chance }) => none * (1 - chance), 1),
    target: weeklyTarget(applications, offers, today),
  };
}

/** The Closed applications the offer forecast learns from: Withdrawn ones say nothing of how far the job seeker gets. */
function forecastHistory(applications: Application[]): Application[] {
  return applications.filter((app) => app.status === "closed" && app.cause !== "withdrawn");
}

/**
 * Of the forecast's Closed applications that reached `point`: how many, how many got past its round
 * (a later Completed interview, or an Offer), and how many ended in an Offer, every one of which got
 * past it. Null when fewer than 3 reached it, too early to tell.
 */
type PointHistory = { reached: number; past: number; offers: number };

function pointHistory(closed: Application[], point: ForecastPoint): PointHistory | null {
  const got = closed.filter((app) => reached(app, point));
  if (got.length < CHANCE_NEEDED) return null;
  return {
    reached: got.length,
    past: got.filter((app) => app.outcome === "offer" || completedInterviews(app).length > POINT_ROUNDS[point]).length,
    offers: got.filter((app) => app.outcome === "offer").length,
  };
}

/**
 * An Active application's chance of an Offer, as the offer forecast gives it (0 to 1), with the
 * round of its point (3 for round 3 or later) and the history behind it.
 */
export type OfferChance = PointHistory & { chance: number; round: number };

/**
 * The offer forecast's chance for an Active application with a Completed interview; null when it is
 * Closed, has none, the job seeker has no Offer yet, or too few reached its point to tell.
 */
export function offerChance(applications: Application[], app: Application): OfferChance | null {
  const point = pointOf(app);
  if (app.status !== "active" || point === null || point === "heard-back" || !applications.some((a) => a.outcome === "offer")) {
    return null;
  }
  const history = pointHistory(forecastHistory(applications), point);
  return history && { ...history, chance: history.offers / history.reached, round: POINT_ROUNDS[point] };
}

/** The simple shares a rough one is put as, half first so it wins a tie. */
const SHARES: readonly [number, number][] = [
  [1, 2],
  [1, 3],
  [2, 3],
  [1, 4],
  [3, 4],
  [1, 5],
  [2, 5],
  [3, 5],
  [4, 5],
  [1, 10],
  [9, 10],
];

/** `n` of `d` (neither all nor none) as a simple share: "half", "1 in 3", or "about 2 in 3" when it isn't exact. */
function roughShare(n: number, d: number): string {
  const [p, q] = SHARES.reduce((best, share) =>
    Math.abs(share[0] / share[1] - n / d) < Math.abs(best[0] / best[1] - n / d) ? share : best,
  );
  const text = 2 * p === q ? "half" : `${p} in ${q}`;
  return p * d === n * q ? text : `about ${text}`;
}

/** The line under a chance of an Offer: getting past the round, then ending in an Offer, which multiply out to it. */
export function offerChanceText({ round, reached, past, offers }: OfferChance): string {
  if (past === 0) return `You haven’t got past round ${round} before.`;
  const share = roughShare(past, reached);
  const often = past === reached ? "every time" : share.endsWith("half") ? `${share} the time` : `${share} times`;
  const ended =
    offers === 0 ? "none of those has ended in an Offer" : `${offers === past ? "all" : roughShare(offers, past)} of those end in an Offer`;
  return `You get past round ${round} ${often}, and ${ended}.`;
}

/**
 * The application page's This process figures, from every application and needing no today: its chance
 * of an Offer and its next interview's category pass rate, each null when there's none to show.
 */
export type ThisProcess = { chance: OfferChance | null; nextUp: PassRate | null };

/** This process for `app`; null when it has no Completed interview, so its page has no card. */
export function thisProcess(applications: Application[], app: Application): ThisProcess | null {
  if (completedInterviews(app).length === 0) return null;
  const next = nextInterview(app);
  return { chance: offerChance(applications, app), nextUp: next && categoryPassRate(applications, next.category) };
}

/** A step of an application's process (Applied, a round, Today, or its outcome) and its date, if it has one. */
export type ProcessStep = { label: string; when: string | null; ahead: boolean };

/**
 * The time between two steps, labelled as a phone's row reads it; `days` is null when it can't be
 * counted, `usually` the job seeker's usual wait beside it, `quiet` that it is Gone quiet.
 */
export type ProcessGap = { label: string; days: number | null; usually: string | null; quiet: boolean };

/** Steps, and a gap between each two: `gaps[i]` runs from `steps[i]` to `steps[i + 1]`. */
export type ProcessTimeline = { steps: ProcessStep[]; gaps: ProcessGap[] };

const gap = (label: string, days: number | null, usually: string | null = null): ProcessGap => ({ label, days, usually, quiet: false });

/** Whole days between two dates or timestamps, by the viewer's calendar. */
function daysBetween(from: string, to: string): number {
  return calendarDaysBetween(parseDay(dayOf(from)), parseDay(dayOf(to)));
}

/**
 * An application's pace: Applied, each Completed interview's round, then how it ends so far. The
 * first gap is the days to the first reply when they are known. `today` is the viewer's, null before
 * hydration, when the days since the last round can't be counted.
 */
export function processTimeline(app: Application, usual: UsualWait, today: Date | null): ProcessTimeline {
  const done = completedInterviews(app).toSorted(byInterviewOrder);
  const rounds = done.map((i) => roundNumber(app, i));
  const steps: ProcessStep[] = [
    { label: "Applied", when: shortDay(parseDay(app.applied_on)), ahead: false },
    ...done.map((i, n) => ({ label: `Round ${rounds[n]}`, when: shortDay(parseDay(i.at!)), ahead: false })),
  ];
  const replied = daysToFirstReply(app);
  const gaps = done.map((i, n): ProcessGap => {
    if (n > 0) return gap(`Round ${rounds[n - 1]} → ${rounds[n]}`, daysBetween(done[n - 1].at!, i.at!));
    if (replied === null) return gap(`To round ${rounds[0]}`, daysBetween(app.applied_on, i.at!));
    return gap("First reply", replied, usual.fromHistory ? `you usually wait ${usual.firstReply}` : null);
  });
  const last = done.at(-1);
  if (last === undefined) return { steps, gaps };
  const end = lastStep(app, last, rounds.at(-1)!, usual, today);
  return { steps: [...steps, end.step], gaps: [...gaps, end.gap] };
}

type End = { step: ProcessStep; gap: ProcessGap };

/** Where a process with a Completed interview stands: its outcome once Closed, the next interview, or Today while Waiting. */
function lastStep(app: Application, last: Interview, round: number, usual: UsualWait, today: Date | null): End {
  const next = nextInterview(app);
  if (app.status === "closed") return outcomeStep(app, last, round);
  if (next !== null) return nextStep(app, last, round, next);
  const days = today === null ? null : (waitingSince(app, today)?.days ?? null);
  const quiet = today === null ? null : goneQuietFor(app, usual, today);
  const since = `Since round ${round}`;
  return {
    step: { label: "Today", when: null, ahead: true },
    gap: quiet === null ? gap(since, days) : { ...gap(since, days, `usually ${quiet.usually}`), quiet: true },
  };
}

function outcomeStep(app: Application, last: Interview, round: number): End {
  const outcome = closedLabel(app) ?? "Closed";
  const closed = app.closed_on;
  return {
    step: { label: outcome, when: closed === null ? null : shortDay(parseDay(closed)), ahead: false },
    gap: gap(`Round ${round} → ${outcome}`, closed === null ? null : daysBetween(last.at!, closed)),
  };
}

function nextStep(app: Application, last: Interview, round: number, next: Interview): End {
  const nextRound = roundNumber(app, next);
  return {
    step: { label: `Round ${nextRound}`, when: next.at === null ? DATE_TBD : shortDay(parseDay(next.at)), ahead: true },
    gap: gap(`Round ${round} → ${nextRound}`, next.at === null ? null : daysBetween(last.at!, next.at)),
  };
}

/** A gap's days as the timeline writes them, saying so when it is Gone quiet; null when they can't be counted. */
export function gapDaysText({ days, quiet }: ProcessGap): string | null {
  if (days === null) return null;
  return quiet ? `${plural(days, "day", "days")} quiet` : plural(days, "day", "days");
}

/** The timeline as a screen reader hears it: a line per step and per gap between them, in order. */
export function timelineText({ steps, gaps }: ProcessTimeline): string[] {
  return steps.flatMap((step, i) => {
    const said = step.when === null ? step.label : `${step.label}, ${step.when}`;
    const between = gaps.at(i);
    if (between === undefined) return [said];
    const parts = [gapDaysText(between), between.usually].filter((part) => part !== null);
    const label = between.label.replace(" → ", " to ");
    return [said, parts.length === 0 ? label : `${label}: ${parts.join(", ")}`];
  });
}

function weeklyTarget(applications: Application[], offers: number, today: Date): WeeklyTarget {
  const tooNew = tooNewToCount(usualWait(applications), today);
  const perOffer = Math.round(applications.filter((app) => !tooNew(app)).length / offers);
  const week = weekOf(today);
  return {
    perOffer,
    weekly: Math.max(1, Math.ceil(perOffer / TARGET_WEEKS)),
    sent: applications.filter((app) => inRange(app.applied_on, { from: week[0].key, to: week[6].key })).length,
  };
}

/** The usual days to a first interview need this many applications with a dated one. */
const FIRST_INTERVIEWS_NEEDED = 5;

/**
 * Dry-spell warning (GLOSSARY.md): the last day booked, if any; the middle number of days to a first
 * interview, null with fewer than 5; and the Monday of the week an application sent today usually gets it in.
 */
export type DrySpell = { lastBooked: Date | null; firstInterview: number | null; fillsWeekOf: Date | null };

/** The dry-spell warning's heading: the last day booked, or nothing at all. */
export function drySpellTitle({ lastBooked }: DrySpell): string {
  return lastBooked === null ? "Nothing booked" : `Nothing booked after ${shortDay(lastBooked)}`;
}

/** The dry-spell warning, or null when an interview is booked more than 14 days ahead or there are no applications. */
export function drySpell(applications: Application[], today: Date): DrySpell | null {
  if (applications.length === 0) return null;
  const from = dayKey(today);
  const booked = applications
    .filter((app) => app.status === "active")
    .flatMap((app) => app.interviews)
    .flatMap((i) => (!i.completed && isScheduled(i) && dayOf(i.at) >= from ? [dayOf(i.at)] : []))
    .toSorted();
  const last = booked.at(-1) ?? null;
  if (last !== null && last > daysBefore(today, -AHEAD_DAYS)) return null;
  const days = applications.flatMap((app) => daysToFirstInterview(app) ?? []).toSorted((a, b) => a - b);
  const firstInterview = days.length >= FIRST_INTERVIEWS_NEEDED ? days[Math.floor((days.length - 1) / 2)] : null;
  return {
    lastBooked: last === null ? null : parseDay(last),
    firstInterview,
    fillsWeekOf:
      firstInterview === null ? null : weekOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() + firstInterview))[0].date,
  };
}

/** Days from applying to an application's first dated interview; null when it has none. */
function daysToFirstInterview(app: Application): number | null {
  const first = app.interviews.flatMap((i) => (i.at === null ? [] : [dayOf(i.at)])).toSorted()[0];
  return first === undefined ? null : Math.max(0, calendarDaysBetween(parseDay(app.applied_on), parseDay(first)));
}

/** A Gone quiet row of Needs a nudge, which a nudge can hold as it is. */
export type GoneQuietRow = Extract<NeedsNudgeRow, { kind: "gone-quiet" }>;

/**
 * Nudge (GLOSSARY.md): the one item from Reports' Now tab that Home shows. The dry-spell warning
 * carries the weekly target, null until the job seeker has one; Ghosted carries how many and the
 * usual wait they're past.
 */
export type Nudge =
  | { kind: "dry-spell"; drySpell: DrySpell; target: WeeklyTarget | null }
  | GoneQuietRow
  | { kind: "ghosted"; count: number; usual: UsualWait }
  | { kind: "weekly-target"; target: WeeklyTarget };

/**
 * The nudge, from the same helpers as the Now tab, in a fixed order: the dry-spell warning, the
 * longest Gone quiet application, the Ghosted ones, then the weekly target while it isn't met this
 * week. Null when none applies.
 */
export function pickNudge(applications: Application[], today: Date): Nudge | null {
  const target = offerForecast(applications, today)?.target ?? null;
  const spell = drySpell(applications, today);
  if (spell !== null) return { kind: "dry-spell", drySpell: spell, target };
  const { usual, nudges } = needsNudge(applications, today);
  // Gone quiet rows come first, longest wait first.
  const [first] = nudges;
  if (first?.kind === "gone-quiet") return first;
  if (first?.kind === "ghosted") return { kind: "ghosted", count: nudges.length, usual };
  if (target !== null && target.sent < target.weekly) return { kind: "weekly-target", target };
  return null;
}
