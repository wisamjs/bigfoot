"use client";

import { useId, type ReactNode } from "react";
import { Card, Skeleton, ToggleGroup, ToggleGroupItem } from "@/components/ui";
import {
  AgendaDays,
  AgendaGroup,
  AgendaGroupSkeleton,
  NothingScheduled,
  UnscheduledDay,
  useAgendaClock,
} from "@/features/interviews/agenda/agenda";
import { CalendarDaysSkeleton, MonthCalendar } from "@/features/interviews/interview-calendar/interview-calendar";
import { InterviewLoadCard } from "@/features/interviews/interview-load/interview-load";
import {
  INTERVIEWS_SHOWN,
  parseInterviewsShown,
  useInterviewsShown,
  type InterviewsShown,
} from "@/features/interviews/interviews-view/interviews-view";
import type { DatedInterview, Interview } from "@/lib/applications";
import { interviewLoad } from "@/lib/interview-load";
import { DATE_TBD } from "@/lib/format";

export type InterviewListsProps = {
  /** Scheduled upcoming interviews of Active applications, soonest first. */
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

/** The interviews page's body: the Show switch, the list it picks, the month calendar, and Your load. */
export function InterviewLists(props: InterviewListsProps) {
  const [shown, setShown] = useInterviewsShown();
  const now = useAgendaClock();
  const load = now && interviewLoad(props.upcoming, props.completed, now);
  const counts: Record<InterviewsShown, number> = {
    "coming-up": props.upcoming.length + props.unscheduled.length,
    completed: props.completed.length,
  };
  return (
    <ListsLayout
      show={<ShowSwitch shown={shown} counts={counts} onShown={setShown} />}
      calendar={<MonthCalendar interviews={props.calendar} />}
      load={load && <InterviewLoadCard load={load} className="max-lg:order-first" />}
      listLabel={shown === "completed" ? "Completed interviews" : "Interviews coming up"}
    >
      {shown === "completed" ? <CompletedList items={props.completed} /> : <ComingUpList {...props} />}
    </ListsLayout>
  );
}

/** The body while the page loads: the switch's label, the calendar, and four days, in skeleton shapes. */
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
      <AgendaGroupSkeleton days={4} ruled={false} />
    </ListsLayout>
  );
}

/**
 * The body's layout, shared by the page and its skeleton so they can't drift apart: the switch, then
 * the list beside the calendar and Your load from `xl` up. Narrower, the calendar comes first, as on
 * Home, with Your load under it, or over it under `lg`.
 */
function ListsLayout({
  show,
  calendar,
  load,
  listLabel,
  children,
}: {
  show: ReactNode;
  calendar: ReactNode;
  load?: ReactNode;
  listLabel: string;
  children: ReactNode;
}) {
  return (
    <>
      {show}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23.75rem]">
        <div className="flex min-w-0 flex-col gap-6 xl:col-start-2 xl:row-start-1">
          <Card asChild className="pt-4">
            <section aria-labelledby="interviews-calendar-title" className="flex min-w-0 flex-col">
              <h2 id="interviews-calendar-title" className="sr-only">
                Calendar
              </h2>
              {calendar}
            </section>
          </Card>
          {load}
        </div>
        <Card asChild className="overflow-hidden xl:col-start-1 xl:row-start-1">
          <section aria-label={listLabel} className="min-w-0 pb-1">
            {children}
          </section>
        </Card>
      </div>
    </>
  );
}

/** The switch between Coming up and Completed, with their counts: one is always picked. */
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

/**
 * Coming up: every Scheduled upcoming interview of an Active application, soonest first, then
 * their Unscheduled ones under Date TBD. With neither, Bigfoot says why, as on Home.
 */
function ComingUpList({ upcoming, unscheduled, waiting }: InterviewListsProps) {
  const now = useAgendaClock();
  if (!now) return <AgendaGroupSkeleton days={4} ruled={false} />;
  if (upcoming.length === 0 && unscheduled.length === 0) {
    return <NothingScheduled waiting={waiting} waitingTitle="No upcoming interviews" ruled={false} level={2} />;
  }
  return (
    <>
      {upcoming.length > 0 && (
        <AgendaGroup id="interviews-coming-up" title="Coming up" count={upcoming.length} ruled={false} level={2}>
          <AgendaDays items={upcoming} now={now} />
        </AgendaGroup>
      )}
      {unscheduled.length > 0 && (
        <AgendaGroup id="interviews-date-tbd" title={DATE_TBD} count={unscheduled.length} ruled={upcoming.length > 0} level={2}>
          <UnscheduledDay items={unscheduled} />
        </AgendaGroup>
      )}
    </>
  );
}

/** Completed: every Completed interview, newest first, muted; or a line saying where they will show. */
function CompletedList({ items }: { items: DatedInterview[] }) {
  const now = useAgendaClock();
  if (!now) return <AgendaGroupSkeleton days={4} ruled={false} />;
  if (items.length === 0) {
    return <p className="m-0 px-4 py-5 text-sm text-body sm:px-6">Interviews show up here once they’re over.</p>;
  }
  return (
    <AgendaGroup id="interviews-completed" title="Completed" count={items.length} ruled={false} level={2}>
      <AgendaDays items={items} now={now} />
    </AgendaGroup>
  );
}
