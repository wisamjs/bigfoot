// The interviews page's Your load card (GLOSSARY.md, "Interviews page"): the Scheduled interviews
// of the weeks ahead, and whether a busy day ahead is one the job seeker's own record says to
// worry about. Worked out each time, in the viewer's days, so call it in the browser.
import { parseDay, type DatedInterview } from "@/lib/applications";
import { dayKey, weekOf } from "@/lib/calendar";
import { longWeekday, shortDay } from "@/lib/format";
import { passed } from "@/lib/reports";

/** How many weeks the card counts: this week and the next three. */
export const LOAD_WEEKS = 4;

/** Each side of the warning's rates needs this many passed or not-passed interviews. */
export const BUSY_RATE_NEEDED = 5;

/** A week's Scheduled interviews, from its Monday. */
export type LoadWeek = { start: Date; label: string; count: number };

/** Passed and known (passed or not passed) completed interviews on some kind of day. */
export type DayRate = { passed: number; known: number };

/** A coming day with two or more interviews, when the job seeker passes less on such days. */
export type BusyDay = {
  /** Its weekday when it is this week, else its date. */
  day: string;
  count: number;
  /** Completed interviews on local days with two or more. */
  busy: DayRate;
  /** Completed interviews on local days with one. */
  single: DayRate;
};

export type InterviewLoad = { weeks: LoadWeek[]; busyDay: BusyDay | null };

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** How many interviews fall on each local day. */
function perDay(items: DatedInterview[]): Map<string, number> {
  const days = new Map<string, number>();
  for (const { interview } of items) {
    const key = dayKey(new Date(interview.at));
    days.set(key, (days.get(key) ?? 0) + 1);
  }
  return days;
}

/**
 * Passed on days with two or more completed interviews against days with one, each counting only
 * the interviews whose result is known.
 */
function dayRates(completed: DatedInterview[]): { busy: DayRate; single: DayRate } {
  const days = perDay(completed);
  const busy = { passed: 0, known: 0 };
  const single = { passed: 0, known: 0 };
  for (const { application, interview } of completed) {
    const result = passed(application, interview);
    if (result === null) continue;
    const side = days.get(dayKey(new Date(interview.at)))! >= 2 ? busy : single;
    side.known += 1;
    if (result) side.passed += 1;
  }
  return { busy, single };
}

const rate = ({ passed, known }: DayRate) => passed / known;

/**
 * The card's weeks and warning, or null when no Scheduled interview falls in the four weeks.
 * `upcoming` is getUpcoming's (Scheduled interviews of open applications), `completed` getCompleted's.
 */
export function interviewLoad(upcoming: DatedInterview[], completed: DatedInterview[], today: Date): InterviewLoad | null {
  const monday = weekOf(today)[0].date;
  const end = dayKey(addDays(monday, 7 * LOAD_WEEKS));
  const ahead = upcoming.filter(({ interview }) => dayKey(new Date(interview.at)) < end);
  if (ahead.length === 0) return null;

  const days = perDay(ahead);
  const weeks = Array.from({ length: LOAD_WEEKS }, (_, i): LoadWeek => {
    const start = addDays(monday, 7 * i);
    const [from, to] = [dayKey(start), dayKey(addDays(start, 7))];
    const count = [...days].filter(([key]) => key >= from && key < to).reduce((sum, [, n]) => sum + n, 0);
    return { start, label: i === 0 ? "This week" : shortDay(start), count };
  });

  // Map keys keep the order they were added in, and `ahead` is soonest first.
  const busiest = [...days].find(([, n]) => n >= 2);
  if (!busiest) return { weeks, busyDay: null };
  const { busy, single } = dayRates(completed);
  const worse = busy.known >= BUSY_RATE_NEEDED && single.known >= BUSY_RATE_NEEDED && rate(busy) < rate(single);
  if (!worse) return { weeks, busyDay: null };
  const [key, count] = busiest;
  const date = parseDay(key);
  const day = key < dayKey(addDays(monday, 7)) ? longWeekday(date) : shortDay(date);
  return { weeks, busyDay: { day, count, busy, single } };
}

const NUMBER_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

/** The warning's heading: how many, in words, and the day. */
export function busyDayTitle({ count, day }: BusyDay): string {
  return `${NUMBER_WORDS[count] ?? count} on ${day}`;
}

/** The warning's line: the job seeker's record on busy days, then on one-interview days. */
export function busyDayRates({ busy, single }: BusyDay): string {
  return `On two-interview days you passed ${busy.passed} of ${busy.known}. On one-interview days, ${single.passed} of ${single.known}.`;
}
