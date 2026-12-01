"use client";

import { useState } from "react";
import { Button, Card, CardHeader, CardTitle, MonthGrid } from "@/components/ui";
import { InterviewDay, InterviewDays, InterviewGroup, interviewDayMarks, InterviewItem } from "@/components/shared";
import { dayKey, daysInOrder, groupByDay, monthStart } from "@/lib/calendar";
import { interviewCount, time } from "@/lib/format";
import type { DatedJourneyInterview } from "@/lib/journey";

/**
 * The journey's interviews card (BIG-197), read-only: the month grid with a dot under each day that
 * has interviews (the brand colour while any is ahead, grey once all are done) and today outlined,
 * then the upcoming interviews after the next one, headed "After that" at every width so it doesn't
 * read as the whole list (BIG-208). On a phone the list comes first, and Show month opens the grid. Nothing here links anywhere: a viewer can't open an interview.
 */
export function JourneyCalendar({
  interviews,
  upcoming,
  now,
}: {
  /** Every interview of the journey, for the grid. */
  interviews: DatedJourneyInterview[];
  /** Upcoming interviews after the next one, soonest first. */
  upcoming: DatedJourneyInterview[];
  now: Date;
}) {
  const [offset, setOffset] = useState(0);
  const [showMonth, setShowMonth] = useState(false);
  const start = monthStart(now, offset);
  const byDay = groupByDay(interviews, (d) => d.interview.at);

  return (
    <Card edge="brand" asChild>
      <section aria-labelledby="journey-interviews-title" className="flex min-w-0 flex-col">
        <CardHeader>
          <CardTitle id="journey-interviews-title">Interviews</CardTitle>
          <Button
            variant="link"
            aria-expanded={showMonth}
            aria-controls="journey-month"
            onClick={() => setShowMonth(!showMonth)}
            className="sm:hidden"
          >
            {showMonth ? "Hide month" : "Show month"}
          </Button>
        </CardHeader>

        <div id="journey-month" className={`flex flex-col gap-3 px-4 pb-4 sm:px-6 ${showMonth ? "" : "max-sm:hidden"}`}>
          <MonthGrid
            id="journey-calendar"
            month={start}
            onStep={(step) => setOffset(offset + step)}
            marks={interviewDayMarks(byDay, now, "bg-brand")}
            today={now}
          />
          <Legend />
        </div>

        <UpcomingList upcoming={upcoming} now={now} />
      </section>
    </Card>
  );
}

function Legend() {
  return (
    <p aria-hidden className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-body">
      <span className="inline-flex items-center gap-1.5">
        <span className="size-1.5 rounded-full bg-brand" /> Coming up
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-1.5 rounded-full bg-body-subtle" /> Done
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-3 rounded-sm border border-line-brand" /> Today
      </span>
    </p>
  );
}

/** "After that": each upcoming interview after the next, by day (BIG-328). */
function UpcomingList({ upcoming, now }: { upcoming: DatedJourneyInterview[]; now: Date }) {
  return (
    <InterviewGroup
      id="journey-after-title"
      title="After that"
      count={upcoming.length > 0 ? interviewCount(upcoming.length, { more: true }) : undefined}
      ruled="wide"
    >
      {upcoming.length === 0 ? (
        <p className="m-0 px-4 pb-5 text-sm text-body sm:px-6">Nothing else booked yet.</p>
      ) : (
        <InterviewDays>
          {daysInOrder(upcoming, (d) => d.interview.at).map((day) => {
            const today = day.key === dayKey(now);
            return (
              <InterviewDay key={day.key} at={day.items[0].interview.at} tone={today ? "today" : "outline"}>
                {day.items.map((d) => (
                  <UpcomingItem key={`${d.interview.at}-${d.application.company}-${d.interview.title}`} item={d} today={today} />
                ))}
              </InterviewDay>
            );
          })}
        </InterviewDays>
      )}
    </InterviewGroup>
  );
}

/**
 * One interview after the next, read-only: its time (blue today), title, and company and role. The
 * day's tile gives the day, so it no longer says how far off it is (as BIG-267 did for the agenda).
 */
function UpcomingItem({ item: { application, interview }, today }: { item: DatedJourneyInterview; today: boolean }) {
  return (
    <InterviewItem
      overline={
        <time dateTime={interview.at} className={today ? "text-tone-blue-fg" : undefined}>
          {time(new Date(interview.at))}
        </time>
      }
      title={interview.title}
      subtitle={`${application.company} · ${application.title}`}
    />
  );
}
