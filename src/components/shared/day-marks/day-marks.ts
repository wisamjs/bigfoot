import type { DayMark } from "@/components/ui";
import { interviewCount } from "@/lib/format";

/**
 * The dot colour of a day with an interview still ahead: blue in the app, as Home's today tile, and
 * the brand colour on the journey, whose legend names it.
 */
export type AheadDot = "bg-tone-blue-fg" | "bg-brand";

/**
 * The month grid's marks for the days that have interviews (BIG-315): `ahead` while any of a day's
 * interviews is still to come, grey once all are past, each labelled with how many interviews the
 * day holds. Both the app's calendar and the journey's build their marks here.
 */
export function interviewDayMarks(
  byDay: ReadonlyMap<string, readonly { interview: { at: string } }[]>,
  now: Date,
  ahead: AheadDot,
): Map<string, DayMark> {
  return new Map(
    [...byDay].map(([key, items]) => [
      key,
      {
        dot: items.every((d) => new Date(d.interview.at) < now) ? "bg-body-subtle" : ahead,
        label: interviewCount(items.length),
      },
    ]),
  );
}
