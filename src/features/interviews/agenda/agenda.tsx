import type { ReactNode } from "react";
import { cn } from "cn";
import { useIsClient } from "@/hooks/use-is-client";
import { useMediaQuery } from "@/hooks/use-media-query";
import { CalendarBigfoot, ClockBigfoot, DateTileSkeleton, InterviewItem } from "@/components/shared";
import { Item, ItemGroup, Skeleton } from "@/components/ui";
import { roundNumber, roundTitle, type DatedInterview, type Interview } from "@/lib/applications";
import { dayKey } from "@/lib/calendar";
import { DATE_TBD, fullDay, time } from "@/lib/format";
import { interviewHref } from "@/lib/routes";

// The agenda's parts: its groups of interviews under a heading and count, its rows, and its empty
// states. Home's interviews card (upcoming-interviews) and the interviews page (BIG-308) both list
// interviews with them.

export function interviewCount(n: number) {
  return `${n} ${n === 1 ? "interview" : "interviews"}`;
}

/** A heading's level: 3 under Home's card title, 2 under the interviews page's h1. */
type HeadingLevel = 2 | 3;

/** A group's list and its skeleton, so the two can't drift apart. */
const listClasses = "gap-0.5 px-1 pb-3 sm:px-3";

/**
 * A group of interviews: its heading ("Coming up", "Date TBD") and count over its rows. `ruled`
 * sets it off from the group above it with a line.
 */
export function AgendaGroup({
  id,
  title,
  count,
  ruled = true,
  level = 3,
  children,
}: {
  id: string;
  title: string;
  count: number;
  ruled?: boolean;
  level?: HeadingLevel;
  children: ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section aria-labelledby={id} className={cn(ruled && "border-t border-line")}>
      <div className="flex items-baseline justify-between gap-3 px-4 pt-4 pb-2 sm:px-6">
        <Heading id={id} className="m-0 type-eyebrow text-body">
          {title}
        </Heading>
        <span className="type-meta text-body">{interviewCount(count)}</span>
      </div>
      <AgendaRows>{children}</AgendaRows>
    </section>
  );
}

/** The rows of interviews, without a heading: a group's, or Home's interviews card's (BIG-269). */
export function AgendaRows({ children }: { children: ReactNode }) {
  return <ItemGroup className={listClasses}>{children}</ItemGroup>;
}

/**
 * Today, and whether the screen is a phone's, for AgendaItem. Dates and times are the job seeker's
 * own, so rows render only in the browser: null on the server, which sends skeleton rows instead.
 */
export function useAgendaClock(): { now: Date; phone: boolean } | null {
  const isClient = useIsClient();
  const phone = !useMediaQuery("(min-width: 640px)");
  // eslint-disable-next-line @eslint-react/purity -- today is read on each render on purpose: the rows render only in the browser (isClient), and a stored date would go stale past midnight.
  return isClient ? { now: new Date(), phone } : null;
}

/**
 * One interview in the agenda, past or upcoming: a link to its interview page, in this tab (a page
 * of Bigfoot's, so no external-link icon). Its DateTile gives the month, as the lists run over
 * months, and is muted once past and blue today. On a wide screen the company and role follow the
 * title, and the time and a chevron end the row; on a phone (BIG-195) the time sits under the tile
 * (BIG-267), and the company alone follows the title.
 */
export function AgendaItem({ item: { application, interview }, now, phone }: { item: DatedInterview; now: Date; phone: boolean }) {
  const at = new Date(interview.at);
  const past = at < now;
  const tone = past ? "muted" : dayKey(at) === dayKey(now) ? "today" : "outline";
  return (
    <InterviewItem
      href={interviewHref(application.id, interview.id)}
      // The link's name, in full (WCAG 2.5.3: a name from the content, not an aria-label that leaves the visible text out).
      name={`${application.company}, ${interview.title}, ${fullDay(at)} at ${time(at)}`}
      tile={
        phone
          ? { at: interview.at, tone, under: <span className="text-xs font-medium whitespace-nowrap text-body">{time(at)}</span> }
          : { at: interview.at, tone, label: "month" }
      }
      title={interview.title}
      past={past}
      subtitle={phone ? application.company : `${application.company} · ${application.title}`}
      end={phone ? undefined : <span className="whitespace-nowrap">{time(at)}</span>}
      mark={phone ? null : undefined}
    />
  );
}

/**
 * One Unscheduled interview of an In progress application (BIG-221): a dashed "TBD" tile, its
 * title, and its company and round number, linking to its interview page.
 */
export function UnscheduledItem({ item: { application, interview } }: { item: DatedInterview<Interview> }) {
  const round = roundNumber(application, interview);
  return (
    <InterviewItem
      href={interviewHref(application.id, interview.id)}
      name={`${application.company}, ${roundTitle(round, interview.title)}, ${DATE_TBD}`}
      tile={{ at: null }}
      title={interview.title}
      subtitle={`${application.company} · Round ${round}`}
    />
  );
}

/**
 * No upcoming interview to list (BIG-97, BIG-173): with applications waiting to hear back, Bigfoot
 * checks the time, under `waitingTitle`; otherwise all is quiet.
 */
export function NothingScheduled({
  waiting,
  waitingTitle,
  ruled = true,
  level = 3,
}: {
  waiting: number;
  waitingTitle: string;
  ruled?: boolean;
  level?: HeadingLevel;
}) {
  if (waiting > 0) {
    const one = waiting === 1;
    return (
      <EmptyAgenda illustration={<ClockBigfoot className="h-auto w-50 max-w-full" />} title={waitingTitle} ruled={ruled} level={level}>
        {waiting} {one ? "application is" : "applications are"} waiting to hear back. When an interview is booked, add it here.
      </EmptyAgenda>
    );
  }
  return (
    <EmptyAgenda
      illustration={<CalendarBigfoot className="h-auto w-50 max-w-full" />}
      title="All quiet in the woods"
      ruled={ruled}
      level={level}
    >
      Interviews you add show up here and on the calendar.
    </EmptyAgenda>
  );
}

function EmptyAgenda({
  illustration,
  title,
  ruled,
  level,
  children,
}: {
  illustration: ReactNode;
  title: string;
  ruled: boolean;
  level: HeadingLevel;
  children: ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className={cn("flex flex-col items-center gap-3 px-6 pt-6 pb-8 text-center", ruled && "border-t border-line")}>
      {illustration}
      <Heading className="m-0 type-card-title text-heading">{title}</Heading>
      <p className="m-0 max-w-xs type-meta text-body">{children}</p>
    </div>
  );
}

/** A group while it waits for the browser: its heading and count, and `rows` rows, sized like the real ones. */
export function AgendaGroupSkeleton({ rows, ruled = true }: { rows: number; ruled?: boolean }) {
  return (
    <div aria-hidden className={cn(ruled && "border-t border-line")}>
      <div className="flex justify-between px-4 pt-4 pb-2 sm:px-6">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-20" />
      </div>
      <AgendaRowsSkeleton rows={rows} />
    </div>
  );
}

/** `rows` rows while they wait for the browser, sized like the real ones, without a heading. */
export function AgendaRowsSkeleton({ rows }: { rows: number }) {
  return (
    <ItemGroup aria-hidden className={listClasses}>
      {Array.from({ length: rows }, (_, i) => (
        <Item key={i} asChild>
          <li>
            <DateTileSkeleton />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3.5 w-44 max-w-full" />
            </span>
            <Skeleton className="h-4 w-14 shrink-0" />
            <span className="size-4 shrink-0" />
          </li>
        </Item>
      ))}
    </ItemGroup>
  );
}
