"use client";

import type { ReactNode } from "react";
import { Badge, TextSkeleton, Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui";
import { OUTCOME_TONE } from "@/components/shared/status-tone/status-tone";
import { useIsClient } from "@/hooks/use-is-client";
import { useToday } from "@/hooks/use-today";
import { categoryLabel, OUTCOME_OPTIONS, type Interview, type Outcome } from "@/lib/applications";
import { dayTimeOrTbd, dotted } from "@/lib/format";
import { nextWhen } from "@/lib/when-text";

/** What Next needs of an interview: the applications list's and the journey's alike. */
export type NextInterview = Pick<Interview, "title" | "category" | "at">;

/**
 * The row Next sits in. In a `link` row, today and tomorrow stand out in the brand colour; in a
 * `plain` one (not a link), as a filled brand badge, where brand-pink words would read as a link
 * (hierarchy.md, Signifiers 1). A `picture` (the landing page's decorative list) looks like a link
 * row but holds no control, so it has no Tooltip.
 */
export type NextRow = "link" | "plain" | "picture";

type NextProps = {
  /** The interviews still ahead, soonest first, Unscheduled ones last. */
  upcoming: readonly NextInterview[];
  /** A Done application's outcome, shown as a badge in place of any interview. */
  outcome?: Outcome | null;
  /** The row it sits in: see NextRow. */
  row: NextRow;
  /** With no outcome and nothing ahead. */
  empty?: ReactNode;
};

/** Next with nothing to say on a wide screen. */
const DASH = <span className="text-sm text-body-subtle">—</span>;

/**
 * Next, on a wide screen (BIG-195): the soonest upcoming interview's title, then its when and "+1
 * later" when more are ahead. An Unscheduled one has no when, as the progress pill says the date
 * is TBD (BIG-266). A Done application shows its `outcome`, and one with neither shows `empty`
 * ("—" unless given). Each upcoming interview's title, category, and date show in a Tooltip on
 * hover, focus, or a tap, and are read to screen readers.
 */
export function ApplicationNext({ upcoming, outcome, row, empty = DASH }: NextProps) {
  if (outcome) return <Badge tone={OUTCOME_TONE[outcome]}>{OUTCOME_OPTIONS[outcome].label}</Badge>;
  if (upcoming.length === 0) return <>{empty}</>;
  const [first, ...later] = upcoming;
  return (
    <UpcomingTooltip interviews={upcoming} row={row}>
      <span className="block text-sm font-medium text-heading">{first.title}</span>
      {(first.at !== null || later.length > 0) && (
        <span className="mt-0.5 block">
          <WhenAndLater at={first.at} later={later.length} row={row} />
        </span>
      )}
    </UpcomingTooltip>
  );
}

/**
 * Next on a phone's stacked row, on one line: "Hiring Manager · tomorrow 2:00 PM", the outcome, or
 * `empty` (nothing unless given: a Waiting row's pill says it).
 */
export function ApplicationNextLine({ upcoming, outcome, row, empty = null }: NextProps) {
  if (outcome) {
    return (
      <span className="flex">
        <Badge tone={OUTCOME_TONE[outcome]}>{OUTCOME_OPTIONS[outcome].label}</Badge>
      </span>
    );
  }
  if (upcoming.length === 0) return <>{empty}</>;
  const [first, ...later] = upcoming;
  return (
    <UpcomingTooltip interviews={upcoming} row={row}>
      <span className="font-medium text-heading">{first.title}</span>
      <WhenAndLater at={first.at} later={later.length} row={row} short leadingDot />
    </UpcomingTooltip>
  );
}

/**
 * Next's words as a Tooltip's trigger, above the row's link so a tap opens the tooltip rather than
 * the row. The tooltip lists each upcoming interview, one per line; screen readers hear the same.
 * A picture has no tooltip: just the words.
 */
function UpcomingTooltip({ interviews, row, children }: { interviews: readonly NextInterview[]; row: NextRow; children: ReactNode }) {
  // The server can't know the viewer's time zone, so the dates join after hydration.
  const isClient = useIsClient();
  if (row === "picture") return <span className="block text-xs">{children}</span>;
  const known = (at: string | null) => (isClient || at === null) && dayTimeOrTbd(at);
  // Dotted for the eye; commas for screen readers, as the date has dots of its own.
  const lines = interviews.map((i) => dotted([i.title, categoryLabel(i.category), known(i.at)]));
  const spoken = interviews.map((i) => [i.title, categoryLabel(i.category), known(i.at)].filter(Boolean).join(", "));
  return (
    <Tooltip>
      <TooltipTrigger className="relative z-10 block max-w-full rounded-control text-left text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
        {children}
        <span className="sr-only">
          {interviews.length === 1 ? " Upcoming interview: " : " Upcoming interviews: "}
          {spoken.join("; ")}
        </span>
      </TooltipTrigger>
      {/* aria-label: the words screen readers hear for the tooltip, the same as the trigger's. */}
      <TooltipContent align="start" aria-label={spoken.join("; ")}>
        <span>{lines.join("\n")}</span>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * The next interview's when and "+1 later", joined by dots: "Tomorrow · 2:00 PM · +1 later". An
 * Unscheduled interview has no when. `leadingDot` starts with a dot, for a line with the title
 * before it.
 */
function WhenAndLater({
  at,
  later,
  row,
  short = false,
  leadingDot = false,
}: {
  at: string | null;
  later: number;
  row: NextRow;
  short?: boolean;
  leadingDot?: boolean;
}) {
  const dot = <span className="text-body"> · </span>;
  return (
    <>
      {at !== null && (
        <>
          {leadingDot && dot}
          <NextWhen at={at} short={short} row={row} />
        </>
      )}
      {later > 0 && (
        <>
          {(leadingDot || at !== null) && dot}
          <span className="text-body">+{later} later</span>
        </>
      )}
    </>
  );
}

/**
 * When the next interview is: "Tomorrow · 2:00 PM", "In 2 days · Wed 11:00 AM", "In 11 days · Fri,
 * Dec 4 · 9:30 AM"; `short`, for a phone's one line: "tomorrow 2:00 PM", "in 2 days". Today and
 * tomorrow stand out (`row` says how). A skeleton holds its place until hydration, which can't
 * know the viewer's time zone.
 */
function NextWhen({ at, short, row }: { at: string; short: boolean; row: NextRow }) {
  const today = useToday();
  if (!today) return <TextSkeleton className={short ? "w-16" : "w-36"} />;
  const { text, soon } = nextWhen(new Date(at), today, short);
  const badge = soon && row === "plain";
  const when = (
    <time aria-hidden dateTime={at} className={badge ? undefined : soon ? "font-medium text-fg-brand" : "text-body"}>
      {text}
    </time>
  );
  if (badge) {
    return (
      <Badge tone="brand" nowrap>
        {when}
      </Badge>
    );
  }
  return when;
}
