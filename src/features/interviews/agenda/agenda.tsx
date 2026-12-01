import type { ReactNode } from "react";
import { useIsClient } from "@/hooks/use-is-client";
import {
  CalendarBigfoot,
  ClockBigfoot,
  EmptyState,
  InterviewDay,
  InterviewDays,
  InterviewDaysSkeleton,
  InterviewGroup,
  InterviewGroupSkeleton,
  InterviewItem,
  type DateTileTone,
  type InterviewGroupLevel,
} from "@/components/shared";
import { roundNumber, roundTitle, type DatedInterview, type Interview } from "@/lib/applications";
import { dayKey, daysInOrder } from "@/lib/calendar";
import { DATE_TBD, fullDay, interviewCount, time } from "@/lib/format";
import { interviewHref } from "@/lib/routes";

// The agenda's parts: its groups of interviews under a heading and count, its days of interviews
// (BIG-328), and its empty states. Home's interviews card (upcoming-interviews) and the interviews
// page (BIG-308) both list interviews with them.

/**
 * A group of interviews: its heading ("Coming up", "Date TBD") and count over its days. `ruled`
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
  level?: InterviewGroupLevel;
  children: ReactNode;
}) {
  return (
    <InterviewGroup id={id} title={title} count={interviewCount(count)} ruled={ruled} level={level}>
      {children}
    </InterviewGroup>
  );
}

/**
 * Today, for AgendaDays. Dates and times are the job seeker's own, so days render only in the
 * browser: null on the server, which sends skeleton days instead.
 */
export function useAgendaClock(): Date | null {
  const isClient = useIsClient();
  // eslint-disable-next-line @eslint-react/purity -- today is read on each render on purpose: the days render only in the browser (isClient), and a stored date would go stale past midnight.
  return isClient ? new Date() : null;
}

/**
 * Interviews by day, in the order given (soonest first, or newest first for Completed): each day's
 * DateTile gives the month, as the lists run over months, blue today, muted once past.
 */
export function AgendaDays({ items, now }: { items: DatedInterview[]; now: Date }) {
  return (
    <InterviewDays>
      {daysInOrder(items, (item) => item.interview.at).map((day) => (
        <InterviewDay key={day.key} at={day.items[0].interview.at} tone={dayTone(day.key, day.items[0].interview.at, now)}>
          {day.items.map((item) => (
            <AgendaItem key={item.interview.id} item={item} now={now} />
          ))}
        </InterviewDay>
      ))}
    </InterviewDays>
  );
}

/** A day's tile: blue today, muted once past, outlined while ahead. */
function dayTone(key: string, at: string, now: Date): DateTileTone {
  if (key === dayKey(now)) return "today";
  return new Date(at) < now ? "muted" : "outline";
}

/**
 * One interview in a day, past or upcoming: a link to its interview page, in this tab (a page of
 * Bigfoot's, so no external-link icon). Its time over its title (blue today), "company · role"
 * under it, and a chevron, at every width; its title steps down once it's past.
 */
function AgendaItem({ item: { application, interview }, now }: { item: DatedInterview; now: Date }) {
  const at = new Date(interview.at);
  const today = dayKey(at) === dayKey(now);
  return (
    <InterviewItem
      href={interviewHref(application.id, interview.id)}
      // The link's name, in full (WCAG 2.5.3: a name from the content, not an aria-label that leaves the visible text out).
      name={`${application.company}, ${interview.title}, ${fullDay(at)} at ${time(at)}`}
      overline={<span className={today ? "text-tone-blue-fg" : undefined}>{time(at)}</span>}
      title={interview.title}
      past={at < now}
      subtitle={`${application.company} · ${application.title}`}
    />
  );
}

/**
 * The Unscheduled interviews of In progress applications (BIG-221) as one day: a dashed "TBD"
 * tile, and beside it each one's title over its company and round number, linking to its interview
 * page.
 */
export function UnscheduledDay({ items }: { items: DatedInterview<Interview>[] }) {
  return (
    <InterviewDays>
      <InterviewDay at={null}>
        {items.map((item) => (
          <UnscheduledItem key={item.interview.id} item={item} />
        ))}
      </InterviewDay>
    </InterviewDays>
  );
}

function UnscheduledItem({ item: { application, interview } }: { item: DatedInterview<Interview> }) {
  const round = roundNumber(application, interview);
  return (
    <InterviewItem
      href={interviewHref(application.id, interview.id)}
      name={`${application.company}, ${roundTitle(round, interview.title)}, ${DATE_TBD}`}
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
  level?: InterviewGroupLevel;
}) {
  if (waiting > 0) {
    const one = waiting === 1;
    return (
      <EmptyState illustration={<ClockBigfoot className="h-auto w-50 max-w-full" />} heading={waitingTitle} ruled={ruled} level={level}>
        {waiting} {one ? "application is" : "applications are"} waiting to hear back. When an interview is booked, add it here.
      </EmptyState>
    );
  }
  return (
    <EmptyState
      illustration={<CalendarBigfoot className="h-auto w-50 max-w-full" />}
      heading="All quiet in the woods"
      ruled={ruled}
      level={level}
    >
      Interviews you add show up here and on the calendar.
    </EmptyState>
  );
}

/** A group while it waits for the browser: its heading and count, and `days` days, sized like the real ones. */
export function AgendaGroupSkeleton({ days, ruled = true }: { days: number; ruled?: boolean }) {
  return (
    <InterviewGroupSkeleton ruled={ruled}>
      <InterviewDaysSkeleton days={days} />
    </InterviewGroupSkeleton>
  );
}
