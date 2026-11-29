"use client";

import { useState } from "react";
import { MonthGrid, type DayMark } from "@/components/ui/month-grid";
import { capitalize } from "@/features/applications/when-text";
import { dayDotClasses } from "@/features/journey/journey-text";
import { calendarDaysBetween } from "@/lib/applications";
import { groupByDay, monthStart } from "@/lib/calendar";
import { relativeDays, shortMonth, time } from "@/lib/format";
import type { DatedJourneyInterview } from "@/lib/journey";

/**
 * The Journey's Interviews card (BIG-197), read-only: the month grid with a dot under each day that
 * has Interviews (the brand colour while any is ahead, grey once all are done) and today outlined,
 * then the upcoming Interviews after the next one, headed "After that" at every width so it doesn't
 * read as the whole list (BIG-208). On a phone the list comes first, and Show month opens the grid. Nothing here links anywhere: a Viewer can't open an Interview.
 */
export function JourneyCalendar({
  interviews,
  upcoming,
  now,
}: {
  /** Every Interview of the Journey, for the grid. */
  interviews: DatedJourneyInterview[];
  /** Upcoming Interviews after the next one, soonest first. */
  upcoming: DatedJourneyInterview[];
  now: Date;
}) {
  const [offset, setOffset] = useState(0);
  const [showMonth, setShowMonth] = useState(false);
  const start = monthStart(now, offset);
  const byDay = groupByDay(interviews, (d) => d.interview.at);

  return (
    <section aria-labelledby="journey-interviews-title" className="card flex min-w-0 flex-col border-line-brand-subtle">
      <div className="flex items-center justify-between gap-3 px-4 py-5 sm:px-6">
        <h2 id="journey-interviews-title" className="m-0 text-xl font-bold leading-[1.25] text-heading">
          Interviews
        </h2>
        <button
          type="button"
          aria-expanded={showMonth}
          aria-controls="journey-month"
          onClick={() => setShowMonth(!showMonth)}
          className="touch-target rounded-control font-medium text-fg-brand underline underline-offset-4 hover:text-fg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:hidden"
        >
          {showMonth ? "Hide month" : "Show month"}
        </button>
      </div>

      <div id="journey-month" className={`flex flex-col gap-3 px-4 pb-4 sm:px-6 ${showMonth ? "" : "max-sm:hidden"}`}>
        <MonthGrid id="journey-calendar" month={start} onStep={(step) => setOffset(offset + step)} marks={dayMarks(byDay, now)} today={now} />
        <Legend />
      </div>

      <UpcomingList upcoming={upcoming} now={now} />
    </section>
  );
}

/** The days' dots: the brand colour while any of a day's Interviews is ahead, grey once all are done. */
function dayMarks(byDay: Map<string, DatedJourneyInterview[]>, now: Date): Map<string, DayMark> {
  return new Map(
    [...byDay].map(([key, items]) => [
      key,
      { dot: dayDotClasses(items, now), label: `${items.length} ${items.length === 1 ? "Interview" : "Interviews"}` },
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

/** "After that": each upcoming Interview after the next, with how far off it is. */
function UpcomingList({ upcoming, now }: { upcoming: DatedJourneyInterview[]; now: Date }) {
  return (
    <section aria-labelledby="journey-after-title" className="border-t border-line max-sm:border-t-0">
      <div className="flex items-baseline justify-between gap-3 px-4 pb-2 pt-4 max-sm:pt-0 sm:px-6">
        <h3 id="journey-after-title" className="m-0 text-sm font-semibold text-heading">
          After that
        </h3>
        {upcoming.length > 0 && (
          <span className="text-[13px] text-body">
            {upcoming.length} more {upcoming.length === 1 ? "Interview" : "Interviews"}
          </span>
        )}
      </div>
      {upcoming.length === 0 ? (
        <p className="m-0 px-4 pb-5 text-sm text-body sm:px-6">Nothing else booked yet.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1 px-1 pb-3 sm:px-3">
          {upcoming.map((d) => (
            <UpcomingItem key={`${d.interview.at}-${d.application.company}-${d.interview.title}`} item={d} now={now} />
          ))}
        </ul>
      )}
    </section>
  );
}

function UpcomingItem({ item: { application, interview }, now }: { item: DatedJourneyInterview; now: Date }) {
  const at = new Date(interview.at);
  const relative = relativeDays(calendarDaysBetween(now, at));
  return (
    <li className="flex items-center gap-3.5 rounded-control px-3 py-2.5">
      <time
        dateTime={interview.at}
        className="flex w-12 flex-none flex-col items-center rounded-control border border-line-brand-subtle py-1.5 text-heading"
      >
        <span className="text-[11px] font-bold uppercase tracking-[0.06em]">{shortMonth(at)}</span>
        <span className="text-xl font-bold leading-[1.1]">{at.getDate()}</span>
      </time>
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className="break-words font-semibold text-heading">{interview.title}</span>
        <span className="break-words text-sm text-body">{application.company}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-px whitespace-nowrap text-sm text-body">
        <span className="text-heading">
          {capitalize(relative)}
        </span>
        <span>{time(at)}</span>
      </span>
    </li>
  );
}
