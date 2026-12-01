"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button, Skeleton } from "@/components/ui";
import { InterviewDaysSkeleton } from "@/components/shared";
import { AgendaDays, NothingScheduled, useAgendaClock } from "@/features/interviews/agenda/agenda";
import type { DatedInterview } from "@/lib/applications";

/** How many interviews Home's card lists after the next up card's. */
export const UPCOMING_SHOWN = 3;

/**
 * Home's interviews card body: the Scheduled interviews after the next up card's, by day, then a
 * link to the rest on the interviews page. Unscheduled interviews aren't listed: the interviews
 * page has them in their own group.
 */
export function UpcomingInterviews({ upcoming, waiting }: { upcoming: DatedInterview[]; waiting: number }) {
  return (
    <UpcomingLayout link={<ViewAllInterviews />}>
      <AfterNextUp upcoming={upcoming} waiting={waiting} />
    </UpcomingLayout>
  );
}

/** The card's body while Home loads: three days, and the link's place, in skeleton shapes. */
export function UpcomingInterviewsSkeleton() {
  return (
    <UpcomingLayout link={<Skeleton className="block h-6 w-44" />}>
      <InterviewDaysSkeleton days={UPCOMING_SHOWN} />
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
  const now = useAgendaClock();
  if (upcoming.length === 0) return <NothingScheduled waiting={waiting} waitingTitle="No upcoming interviews" ruled={false} />;
  const after = upcoming.slice(1, 1 + UPCOMING_SHOWN);
  if (after.length === 0) return <p className="m-0 px-4 pb-5 text-sm text-body sm:px-6">Nothing else booked yet.</p>;
  if (!now) return <InterviewDaysSkeleton days={after.length} />;
  return <AgendaDays items={after} now={now} />;
}

/** A text link to the interviews page, with an arrow so it reads as one at rest. */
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
