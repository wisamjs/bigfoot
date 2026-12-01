"use client";

import type { ReactNode } from "react";
import { cn } from "cn";
import { ItemGroup, Skeleton } from "@/components/ui";
import { DateTile, DateTileSkeleton, type DateTileTone } from "@/components/shared/date-tile/date-tile";
import { useIsClient } from "@/hooks/use-is-client";
import { DIDNT_HAPPEN } from "@/lib/applications";
import { DATE_TBD, fullDay } from "@/lib/format";

// Interviews grouped by day: one DateTile per day on the left, that day's interviews
// stacked beside it. Home's interviews card, the interviews page, the journey's "After that", and
// the application page's interviews card all list interviews this way, so a change to how a day
// reads is made once.

/** The days' list, and its skeleton's, so the two can't drift apart: inset in a card that runs to its edges. */
const daysClasses = "gap-1 px-1 pb-3 sm:px-3";

/** The days' list in a card that pads its own content (the application page's interviews card). */
const paddedDaysClasses = "gap-1";

/** A day's tile column: the tile lines up with its first row's title block (the row's py-2.5). */
const tileColumnClasses = "flex w-14 shrink-0 flex-col items-center gap-2 pt-2.5";

/**
 * A list of days, each an InterviewDay. `padded`: it sits in a card that pads its own content.
 * `aria-labelledby`: the heading of the group it lists.
 */
export function InterviewDays({
  padded = false,
  children,
  className,
  "aria-labelledby": labelledBy,
}: {
  padded?: boolean;
  children: ReactNode;
  className?: string;
  "aria-labelledby"?: string;
}) {
  return (
    <ItemGroup aria-labelledby={labelledBy} className={cn(padded ? paddedDaysClasses : daysClasses, className)}>
      {children}
    </ItemGroup>
  );
}

/**
 * Which day: a date (`at`, any moment of it) with its tile's tone, Unscheduled (`at` null, a "TBD"
 * tile), or Abandoned (a dashed grey tile), which has neither a date nor a tone.
 */
type Day =
  | { at: string; tone?: DateTileTone; abandoned?: never }
  | { at: null; tone?: never; abandoned?: never }
  | { abandoned: true; at?: never; tone?: never };

/**
 * One day of interviews: its DateTile, then its rows (InterviewItems without a tile) stacked beside
 * it. Today's tile (`tone="today"`) is blue, with "Today" under it and a blue rail beside its rows.
 * The Unscheduled ones share a "TBD" tile, and a Done application's Abandoned ones a dashed grey
 * one. The tile is for the eye; screen readers hear the day written out before its rows.
 */
export function InterviewDay({ children, ...day }: Day & { children: ReactNode }) {
  const today = day.tone === "today";
  return (
    <li className="flex gap-1 sm:gap-2">
      <div aria-hidden className={tileColumnClasses}>
        <DateTile at={day.at ?? null} tone={day.tone} abandoned={day.abandoned} />
        {today && (
          <>
            <span className="type-eyebrow text-tone-blue-fg">Today</span>
            <span className="min-h-4 w-0.5 flex-1 rounded-full bg-tone-blue-line" />
          </>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <DayName {...day} />
        <ItemGroup className="gap-0.5">{children}</ItemGroup>
      </div>
    </li>
  );
}

/** The day written out for screen readers ("Wednesday, December 2"), in the viewer's time zone once in the browser. */
function DayName(day: Day) {
  const isClient = useIsClient();
  if (day.abandoned) return <span className="sr-only">{DIDNT_HAPPEN}</span>;
  if (day.at === null) return <span className="sr-only">{DATE_TBD}</span>;
  if (!isClient) return null;
  return <span className="sr-only">{fullDay(new Date(day.at))}</span>;
}

/** `days` days of one row each while they wait for the browser, sized like the real ones. */
export function InterviewDaysSkeleton({ days }: { days: number }) {
  return (
    <ul aria-hidden className={cn("m-0 flex list-none flex-col p-0", daysClasses)}>
      {Array.from({ length: days }, (_, i) => (
        <li key={i} className="flex gap-1 sm:gap-2">
          <div className={tileColumnClasses}>
            <DateTileSkeleton />
          </div>
          <span className="flex min-w-0 flex-1 flex-col gap-1.5 px-3 py-2.5">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3.5 w-44 max-w-full" />
          </span>
        </li>
      ))}
    </ul>
  );
}
