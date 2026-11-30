"use client";

import { useId, type ReactNode } from "react";
import { useIsClient } from "@/hooks/use-is-client";
import { useMediaQuery } from "@/hooks/use-media-query";
import { Card, Skeleton, ToggleGroup, ToggleGroupItem } from "@/components/ui";
import { AgendaGroup, AgendaGroupSkeleton, AgendaItem, NothingScheduled, UnscheduledItem } from "@/features/interviews/agenda/agenda";
import { CalendarDaysSkeleton, MonthCalendar } from "@/features/interviews/interview-calendar/interview-calendar";
import {
  INTERVIEWS_SHOWN,
  parseInterviewsShown,
  useInterviewsShown,
  type InterviewsShown,
} from "@/features/interviews/interviews-view/interviews-view";
import type { DatedInterview, Interview } from "@/lib/applications";
import { DATE_TBD } from "@/lib/format";

export type InterviewListsProps = {
  /** Scheduled upcoming interviews of In progress applications, soonest first. */
  upcoming: DatedInterview[];
  /** Their Unscheduled ones, under Date TBD. */
  unscheduled: DatedInterview<Interview>[];
  /** Every Completed interview, newest first. */
  completed: DatedInterview[];
  /** The calendar's interviews (getCalendarInterviews). */
  calendar: DatedInterview[];
  /** Applications waiting to hear back, for Bigfoot's empty state. */
  waiting: number;
};

const SHOWN_LABELS: Record<InterviewsShown, string> = { "coming-up": "Coming up", completed: "Completed" };

/** The interviews page's body (BIG-308): the Show switch, the list it picks, and the month calendar. */
export function InterviewLists(props: InterviewListsProps) {
  const [shown, setShown] = useInterviewsShown();
  const counts: Record<InterviewsShown, number> = {
    "coming-up": props.upcoming.length + props.unscheduled.length,
    completed: props.completed.length,
  };
  return (
    <ListsLayout
      show={<ShowSwitch shown={shown} counts={counts} onShown={setShown} />}
      calendar={<MonthCalendar interviews={props.calendar} />}
      listLabel={shown === "completed" ? "Completed interviews" : "Interviews coming up"}
    >
      {shown === "completed" ? <CompletedList items={props.completed} /> : <ComingUpList {...props} />}
    </ListsLayout>
  );
}

/** The body while the page loads: the switch's label, the calendar, and four rows, in skeleton shapes. */
export function InterviewListsSkeleton() {
  return (
    <ListsLayout
      show={
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-heading">Show</span>
          <Skeleton className="h-11 w-64 max-w-full" />
        </div>
      }
      calendar={<CalendarDaysSkeleton />}
      listLabel="Interviews"
    >
      <AgendaGroupSkeleton rows={4} ruled={false} />
    </ListsLayout>
  );
}

/**
 * The body's layout, shared by the page and its skeleton so they can't drift apart: the switch, then
 * the list beside the calendar from `lg` up. Narrower, the calendar comes first, as on Home.
 */
function ListsLayout({
  show,
  calendar,
  listLabel,
  children,
}: {
  show: ReactNode;
  calendar: ReactNode;
  listLabel: string;
  children: ReactNode;
}) {
  return (
    <>
      {show}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_23.75rem]">
        <Card asChild className="pt-4 lg:col-start-2 lg:row-start-1">
          <section aria-labelledby="interviews-calendar-title" className="flex min-w-0 flex-col">
            <h2 id="interviews-calendar-title" className="sr-only">
              Calendar
            </h2>
            {calendar}
          </section>
        </Card>
        <Card asChild className="overflow-hidden lg:col-start-1 lg:row-start-1">
          <section aria-label={listLabel} className="min-w-0 pb-1">
            {children}
          </section>
        </Card>
      </div>
    </>
  );
}

/** "Show", then Coming up and Completed with their counts: one is always picked. */
function ShowSwitch({
  shown,
  counts,
  onShown,
}: {
  shown: InterviewsShown;
  counts: Record<InterviewsShown, number>;
  onShown: (shown: InterviewsShown) => void;
}) {
  const labelId = useId();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span id={labelId} className="text-sm font-medium text-heading">
        Show
      </span>
      <ToggleGroup
        type="single"
        aria-labelledby={labelId}
        value={shown}
        // Pressing the picked item again would unpick it: the switch always has a value.
        onValueChange={(value) => value && onShown(parseInterviewsShown(value))}
      >
        {INTERVIEWS_SHOWN.map((choice) => (
          <ToggleGroupItem key={choice} value={choice} className="group/item whitespace-nowrap">
            {SHOWN_LABELS[choice]}{" "}
            <span className="font-normal text-body group-data-[state=on]/item:text-fg-brand-strong">{counts[choice]}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

/** Dates and times are the job seeker's own, so the rows render only in the browser; the server sends skeleton rows. */
function useListClock() {
  const isClient = useIsClient();
  const phone = !useMediaQuery("(min-width: 640px)");
  // eslint-disable-next-line @eslint-react/purity -- today is read on each render on purpose: the rows render only in the browser (isClient), and a stored date would go stale past midnight.
  return isClient ? { now: new Date(), phone } : null;
}

/**
 * Coming up: every Scheduled upcoming interview of an In progress application, soonest first, then
 * their Unscheduled ones under Date TBD. With neither, Bigfoot says why, as on Home.
 */
function ComingUpList({ upcoming, unscheduled, waiting }: InterviewListsProps) {
  const clock = useListClock();
  if (!clock) return <AgendaGroupSkeleton rows={4} ruled={false} />;
  if (upcoming.length === 0 && unscheduled.length === 0) {
    return <NothingScheduled waiting={waiting} waitingTitle="No upcoming interviews" ruled={false} level={2} />;
  }
  return (
    <>
      {upcoming.length > 0 && (
        <AgendaGroup id="interviews-coming-up" title="Coming up" count={upcoming.length} ruled={false} level={2}>
          {upcoming.map((item) => (
            <AgendaItem key={item.interview.id} item={item} now={clock.now} phone={clock.phone} wideLabel="month" />
          ))}
        </AgendaGroup>
      )}
      {unscheduled.length > 0 && (
        <AgendaGroup id="interviews-date-tbd" title={DATE_TBD} count={unscheduled.length} ruled={upcoming.length > 0} level={2}>
          {unscheduled.map((item) => (
            <UnscheduledItem key={item.interview.id} item={item} />
          ))}
        </AgendaGroup>
      )}
    </>
  );
}

/** Completed: every Completed interview, newest first, muted; or a line saying where they will show. */
function CompletedList({ items }: { items: DatedInterview[] }) {
  const clock = useListClock();
  if (!clock) return <AgendaGroupSkeleton rows={4} ruled={false} />;
  if (items.length === 0) {
    return <p className="m-0 px-4 py-5 text-sm text-body sm:px-6">Interviews show up here once they’re over.</p>;
  }
  return (
    <AgendaGroup id="interviews-completed" title="Completed" count={items.length} ruled={false} level={2}>
      {items.map((item) => (
        <AgendaItem key={item.interview.id} item={item} now={clock.now} phone={clock.phone} wideLabel="month" />
      ))}
    </AgendaGroup>
  );
}
