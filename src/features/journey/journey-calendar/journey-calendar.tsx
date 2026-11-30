"use client";

import { useState } from "react";
import { Button, Card, CardHeader, CardTitle, ItemGroup, MonthGrid, type DayMark } from "@/components/ui";
import { InterviewItem } from "@/components/shared";
import { capitalize } from "@/lib/when-text";
import { dayDotClasses } from "@/features/journey/journey-text/journey-text";
import { calendarDaysBetween } from "@/lib/applications";
import { groupByDay, monthStart } from "@/lib/calendar";
import { relativeDays, time } from "@/lib/format";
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
            marks={dayMarks(byDay, now)}
            today={now}
          />
          <Legend />
        </div>

        <UpcomingList upcoming={upcoming} now={now} />
      </section>
    </Card>
  );
}

/** The days' dots: the brand colour while any of a day's interviews is ahead, grey once all are done. */
function dayMarks(byDay: Map<string, DatedJourneyInterview[]>, now: Date): Map<string, DayMark> {
  return new Map(
    [...byDay].map(([key, items]) => [
      key,
      { dot: dayDotClasses(items, now), label: `${items.length} ${items.length === 1 ? "interview" : "interviews"}` },
    ]),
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

/** "After that": each upcoming interview after the next, with how far off it is. */
function UpcomingList({ upcoming, now }: { upcoming: DatedJourneyInterview[]; now: Date }) {
  return (
    <section aria-labelledby="journey-after-title" className="border-t border-line max-sm:border-t-0">
      <div className="flex items-baseline justify-between gap-3 px-4 pt-4 pb-2 max-sm:pt-0 sm:px-6">
        <h3 id="journey-after-title" className="m-0 type-eyebrow text-body">
          After that
        </h3>
        {upcoming.length > 0 && (
          <span className="type-meta text-body">
            {upcoming.length} more {upcoming.length === 1 ? "interview" : "interviews"}
          </span>
        )}
      </div>
      {upcoming.length === 0 ? (
        <p className="m-0 px-4 pb-5 text-sm text-body sm:px-6">Nothing else booked yet.</p>
      ) : (
        <ItemGroup className="gap-1 px-1 pb-3 sm:px-3">
          {upcoming.map((d) => (
            <UpcomingItem key={`${d.interview.at}-${d.application.company}-${d.interview.title}`} item={d} now={now} />
          ))}
        </ItemGroup>
      )}
    </section>
  );
}

/** One interview after the next, read-only: its DateTile, title, and company, then how far off it is over its time. */
function UpcomingItem({ item: { application, interview }, now }: { item: DatedJourneyInterview; now: Date }) {
  const at = new Date(interview.at);
  const relative = relativeDays(calendarDaysBetween(now, at));
  return (
    <InterviewItem
      tile={{ at: interview.at }}
      title={interview.title}
      subtitle={application.company}
      end={
        <span className="flex flex-col items-end gap-px whitespace-nowrap">
          <span className="text-heading">{capitalize(relative)}</span>
          <time dateTime={interview.at}>{time(at)}</time>
        </span>
      }
    />
  );
}
