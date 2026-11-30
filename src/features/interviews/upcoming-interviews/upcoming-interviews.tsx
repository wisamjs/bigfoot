"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button, Skeleton } from "@/components/ui";
import { AgendaItem, AgendaRows, AgendaRowsSkeleton, NothingScheduled, useAgendaClock } from "@/features/interviews/agenda/agenda";
import type { DatedInterview } from "@/lib/applications";

/** How many interviews Home's card lists after the next up card's. */
export const UPCOMING_SHOWN = 3;

/**
 * Home's interviews card body (BIG-269): what's booked after the next up card, then "View all
 * interviews" for the rest, on the interviews page. `upcoming` is every Scheduled upcoming interview
 * of an In progress application, soonest first (getUpcoming); its first is the next up card's, so the
 * card lists the three after it, each row as the interviews page draws it. Unscheduled interviews
 * aren't listed here: the interviews page has them under Date TBD.
 *
 * With nothing upcoming, Bigfoot says why, as the interviews page does; with only the next up card's
 * interview, a line says nothing else is booked.
 */
export function UpcomingInterviews({ upcoming, waiting }: { upcoming: DatedInterview[]; waiting: number }) {
  return (
    <UpcomingLayout link={<ViewAllInterviews />}>
      <AfterNextUp upcoming={upcoming} waiting={waiting} />
    </UpcomingLayout>
  );
}

/** The card's body while Home loads: three rows, and the link's place, in skeleton shapes. */
export function UpcomingInterviewsSkeleton() {
  return (
    <UpcomingLayout link={<Skeleton className="block h-6 w-44" />}>
      <AgendaRowsSkeleton rows={UPCOMING_SHOWN} />
    </UpcomingLayout>
  );
}

/** The card's body and its skeleton, so the two can't drift apart: the list, then the link under a rule. */
function UpcomingLayout({ link, children }: { link: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      {children}
      <div className="border-t border-line px-4 py-3 sm:px-6">{link}</div>
    </div>
  );
}

function AfterNextUp({ upcoming, waiting }: { upcoming: DatedInterview[]; waiting: number }) {
  const clock = useAgendaClock();
  if (upcoming.length === 0) return <NothingScheduled waiting={waiting} waitingTitle="No upcoming interviews" ruled={false} />;
  const after = upcoming.slice(1, 1 + UPCOMING_SHOWN);
  if (after.length === 0) return <p className="m-0 px-4 pb-5 text-sm text-body sm:px-6">Nothing else booked yet.</p>;
  if (!clock) return <AgendaRowsSkeleton rows={after.length} />;
  return (
    <AgendaRows>
      {after.map((item) => (
        <AgendaItem key={item.interview.id} item={item} now={clock.now} phone={clock.phone} />
      ))}
    </AgendaRows>
  );
}

/** "View all interviews →": a text link to the interviews page, with an arrow so it reads as one at rest. */
function ViewAllInterviews() {
  return (
    <Button asChild variant="link" className="text-base">
      <Link href="/interviews">
        View all interviews
        <ArrowRight aria-hidden className="size-4" />
      </Link>
    </Button>
  );
}
