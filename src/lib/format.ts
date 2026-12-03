// One fixed locale, so a kind of date reads the same on every page: add a format here, not an Intl
// formatter in a component. These use the running machine's time zone, so call them in the browser
// after hydration (an interview belongs to the job seeker's own day); utcLongDate is the exception.

/** US English puts the month first and uses a 12-hour clock, as the applications rows always have. */
const LOCALE = "en-US";

const formatter = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE, options);

const shortDayFormat = formatter({ month: "short", day: "numeric" });
const weekdayDayFormat = formatter({ weekday: "short", month: "short", day: "numeric" });
const fullDayFormat = formatter({ weekday: "long", month: "long", day: "numeric" });
const fullDayWithYearFormat = formatter({ weekday: "long", month: "long", day: "numeric", year: "numeric" });
const dayWithYearFormat = formatter({ month: "short", day: "numeric", year: "numeric" });
const timeFormat = formatter({ hour: "numeric", minute: "2-digit" });
const monthYearFormat = formatter({ month: "long", year: "numeric" });
const longMonthFormat = formatter({ month: "long" });
const shortMonthFormat = formatter({ month: "short" });
const shortWeekdayFormat = formatter({ weekday: "short" });
const longWeekdayFormat = formatter({ weekday: "long" });
const utcLongDateFormat = formatter({ month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const timeZoneFormat = formatter({ timeZoneName: "longGeneric" });
const numberFormat = new Intl.NumberFormat(LOCALE);

/** A day, without its weekday or year. */
export function shortDay(date: Date): string {
  return shortDayFormat.format(date);
}

/** A day with its short weekday. */
export function weekdayDay(date: Date): string {
  return weekdayDayFormat.format(date);
}

/** A day in full, as the calendars name their days. */
export function fullDay(date: Date): string {
  return fullDayFormat.format(date);
}

/** A day in full with its year, for the date picker's days. */
export function fullDayWithYear(date: Date): string {
  return fullDayWithYearFormat.format(date);
}

/** A day with its year, for dates that can be a year or more back. */
export function dayWithYear(date: Date): string {
  return dayWithYearFormat.format(date);
}

export function time(date: Date): string {
  return timeFormat.format(date);
}

/** An interview's moment, wherever it is written out. */
export function dayTime(date: Date): string {
  return `${weekdayDay(date)} · ${time(date)}`;
}

/** What an Unscheduled interview shows where its date would be. */
export const DATE_TBD = "Date TBD";

/** An interview's moment as `dayTime` writes it, or `DATE_TBD` for an Unscheduled one (`at` null). */
export function dayTimeOrTbd(at: string | null): string {
  return at === null ? DATE_TBD : dayTime(new Date(at));
}

/** A moment within the next week, where the weekday says which day. */
export function weekdayTime(date: Date): string {
  return `${shortWeekday(date)} ${time(date)}`;
}

/** A moment that can be a year or more back. */
export function dayTimeWithYear(date: Date): string {
  return `${dayWithYear(date)} · ${time(date)}`;
}

/** A calendar's month. */
export function monthYear(date: Date): string {
  return monthYearFormat.format(date);
}

/** A month's name alone, as in "since September". */
export function longMonth(date: Date): string {
  return longMonthFormat.format(date);
}

/** A date tile's month. */
export function shortMonth(date: Date): string {
  return shortMonthFormat.format(date);
}

/** A calendar's weekday heading. */
export function shortWeekday(date: Date): string {
  return shortWeekdayFormat.format(date);
}

export function longWeekday(date: Date): string {
  return longWeekdayFormat.format(date);
}

/** "today", "tomorrow", "yesterday", "in 2 days", "26 days ago": a day `days` from today. */
export function relativeDays(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

/** The same in every time zone: for dates that name a day, not a moment. */
export function utcLongDate(date: Date): string {
  return utcLongDateFormat.format(date);
}

/** The viewer's time zone by name, or its IANA id when the browser has no name for it. */
export function timeZoneName(date: Date): string {
  const part = timeZoneFormat.formatToParts(date).find((p) => p.type === "timeZoneName");
  return part?.value ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** A count with thousands separators, as character limits are written. */
export function count(n: number): string {
  return numberFormat.format(n);
}

/**
 * "1 interview", "3 interviews", or with `more`, "2 more interviews": how many interviews, as every
 * group heading, calendar day, and strip of marks writes it.
 */
export function interviewCount(n: number, { more = false }: { more?: boolean } = {}): string {
  return `${n} ${more ? "more " : ""}${n === 1 ? "interview" : "interviews"}`;
}

/** Text parts joined by " · ", leaving out the empty ones, so no line starts or ends with a dot. */
export function dotted(parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" · ");
}
