"use client";

import { TextSkeleton } from "@/components/ui";
import { useIsClient } from "@/hooks/use-is-client";
import { capitalize as capitalizeText, readyByWeekday } from "@/lib/when-text";
import { useToday } from "@/hooks/use-today";
import { calendarDaysBetween, parseDay } from "@/lib/applications";
import { longWeekday, relativeDays, shortDay, time, weekdayDay } from "@/lib/format";

// An interview's moment belongs to the viewer's time zone, which the server can't know, so each of
// these renders after hydration. Until then a TextSkeleton holds its place, as wide as the words
// usually are, so nothing moves when they arrive.

/**
 * An interview's day and time, "Wed, Dec 2 · 1:30 PM", in the viewer's time zone. A narrow line
 * breaks it only at the dot, never inside the day or the time.
 */
export function InterviewDayTime({ at }: { at: string }) {
  const isClient = useIsClient();
  if (!isClient) return <TextSkeleton className="w-36" />;
  const date = new Date(at);
  return (
    <time dateTime={at}>
      <span className="whitespace-nowrap">{weekdayDay(date)}</span> · <span className="whitespace-nowrap">{time(date)}</span>
    </time>
  );
}

/** An interview's time alone, "1:30 PM", under or beside the date tile that gives its day. */
export function InterviewTime({ at, className }: { at: string; className?: string }) {
  const isClient = useIsClient();
  if (!isClient) return <TextSkeleton className="w-14" />;
  return (
    <time dateTime={at} className={className}>
      {time(new Date(at))}
    </time>
  );
}

/**
 * How far a date is from today, in the viewer's time zone: "in 2 days", "today", "26 days ago".
 * A date-only value (YYYY-MM-DD) counts from that calendar day. `capitalize` starts it with a capital,
 * to follow a " · ".
 */
export function DaysFromToday({ date, capitalize = false }: { date: string; capitalize?: boolean }) {
  const today = useToday();
  if (!today) return <TextSkeleton className="w-16" />;
  const days = relativeDays(calendarDaysBetween(today, parseDay(date)));
  return <>{capitalize ? capitalizeText(days) : days}</>;
}

/** A moment's day without the year or time, "Nov 13", in the viewer's time zone: an interview's, or when a posting was saved. */
export function ShortDay({ at }: { at: string }) {
  const isClient = useIsClient();
  if (!isClient) return <TextSkeleton className="w-12" />;
  return <time dateTime={at}>{shortDay(new Date(at))}</time>;
}

/**
 * "Get ready for Wednesday" when the interview is within the next 7 days, otherwise "Get ready for
 * Dec 2".
 */
export function GetReadyFor({ at }: { at: string }) {
  const today = useToday();
  if (!today) {
    return (
      <>
        Get ready for <TextSkeleton className="w-20" />
      </>
    );
  }
  const date = new Date(at);
  return <>Get ready for {readyByWeekday(date, today) ? longWeekday(date) : shortDay(date)}</>;
}
