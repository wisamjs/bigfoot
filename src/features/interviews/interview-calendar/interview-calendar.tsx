"use client";

import type { ReactNode } from "react";
import { useCalendarView, type CalendarView } from "@/features/interviews/interview-calendar/calendar-view";
import { InterviewItem } from "@/components/shared";
import { interviewCount } from "@/features/interviews/agenda/agenda";
import { interviewHref } from "@/lib/routes";
import { useIsClient } from "@/hooks/use-is-client";
import { useMediaQuery } from "@/hooks/use-media-query";
import { Button, DayGrid, ItemGroup, MonthGrid, type DayMark, Skeleton } from "@/components/ui";
import type { DatedInterview } from "@/lib/applications";
import { fullDay, time } from "@/lib/format";
import { dayKey, groupByDay, monthOffset, monthStart, weekOf } from "@/lib/calendar";

/** The local day a `YYYY-MM-DD` key names, or null for anything else. */
function parseDayKey(key: string | null): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key ?? "");
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dayKey(date) === key ? date : null;
}

/**
 * The interviews page's calendar (BIG-36, BIG-308): a month grid, Monday first, then the picked day's
 * interviews: every interview of an In progress application and every completed one of a Done
 * application (BIG-206), past ones muted. Any day of the month can be picked; today is picked until
 * another day is. The page lists the interviews itself, so the calendar has no agenda; Home had one
 * until its interviews card shortened (BIG-269).
 * On a phone (BIG-195) the grid gives way to this week's row of days, with "Show month" for the
 * grid; another month, or a picked day outside this week, shows the grid too.
 * Its month and day are kept in the page's URL. Days and times are the job seeker's own, so the
 * calendar renders only in the browser; the server sends CalendarDaysSkeleton, the same layout in
 * skeleton shapes.
 */
export function MonthCalendar({ interviews }: { interviews: DatedInterview[] }) {
  const isClient = useIsClient();
  const view = useCalendarView();
  const wide = useMediaQuery(WIDE);

  if (!isClient) return <CalendarDaysSkeleton />;

  // eslint-disable-next-line @eslint-react/purity -- today is read on each render on purpose: the calendar renders only in the browser (isClient above), and a stored date would go stale past midnight.
  const now = new Date();
  return <CalendarDays {...calendarDays(interviews, view, now)} view={view} wide={wide} now={now} />;
}

/** From a phone's width up, the calendar shows the month grid rather than this week's row (BIG-195). */
const WIDE = "(min-width: 640px)";

/** The month the view shows (`offset` from this one), the interviews by day, and the picked day: today until another is picked. */
function calendarDays(interviews: DatedInterview[], view: CalendarView, now: Date) {
  const offset = monthOffset(view.month, now);
  return {
    offset,
    start: monthStart(now, offset),
    byDay: groupByDay(interviews, (d) => d.interview.at),
    picked: parseDayKey(view.day) ?? now,
  };
}

/** The days to pick from, then the picked day's interviews. */
function CalendarDays({
  view,
  wide,
  now,
  offset,
  picked,
  byDay,
}: ReturnType<typeof calendarDays> & { view: CalendarView; wide: boolean; now: Date }) {
  return (
    <div className="flex flex-col gap-3 px-4 pb-4 sm:px-6">
      <DayPicker view={view} wide={wide} now={now} offset={offset} picked={picked} byDay={byDay} />
      <PickedDay date={picked} items={byDay.get(dayKey(picked)) ?? []} now={now} />
    </div>
  );
}

/**
 * The days to pick from: the month grid under its name and arrows, or on a phone this week's row
 * with "Show month" (BIG-195). A phone shows the grid for another month or a picked day outside
 * this week, with "Show this week" to go back.
 */
function DayPicker({
  view,
  wide,
  now,
  offset,
  picked,
  byDay,
}: {
  view: CalendarView;
  wide: boolean;
  now: Date;
  offset: number;
  picked: Date;
  byDay: DayInterviews;
}) {
  const todayKey = dayKey(now);
  const pickedKey = dayKey(picked);
  const start = monthStart(now, offset);
  // This month and today are the default view, so they stay out of the URL.
  const goTo = (next: number) => view.setView(next === 0 ? null : monthStart(now, next), null);
  const pick = (key: string) => view.setView(offset === 0 ? null : start, key === todayKey ? null : key);

  const days = { marks: dayMarks(byDay, now), today: now, picking: { picked: pickedKey, onPick: pick } };

  const week = weekOf(now);
  const inWeek = week.some((d) => d.key === pickedKey);
  if (wide || view.showMonth || offset !== 0 || !inWeek) {
    const showWeek = () => view.setView(null, inWeek && pickedKey !== todayKey ? pickedKey : null, false);
    return (
      <>
        <MonthGrid id="calendar" month={start} onStep={(step) => goTo(offset + step)} {...days} />
        {!wide && <ViewToggle onClick={showWeek}>Show this week</ViewToggle>}
      </>
    );
  }
  return (
    <>
      {/* The phone's calendar until "Show month" (BIG-195): this week, Monday first, as one row of the grid's day tiles. */}
      <DayGrid label="This week" weeks={[week]} {...days} />
      <ViewToggle onClick={() => view.setView(null, view.day, true)}>Show month</ViewToggle>
    </>
  );
}

/** "Show month" under the phone's week row, or "Show this week" under the grid it opened: underlined at rest, as phones don't hover. */
function ViewToggle({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="link" onClick={onClick} className="self-start">
      {children}
    </Button>
  );
}

/** The days' dots: blue while any of a day's interviews is ahead, grey once all are past. */
function dayMarks(byDay: DayInterviews, now: Date): Map<string, DayMark> {
  return new Map(
    [...byDay].map(([key, items]) => [
      key,
      {
        dot: items.every((d) => new Date(d.interview.at) < now) ? "bg-body-subtle" : "bg-tone-blue-fg",
        label: interviewCount(items.length),
      },
    ]),
  );
}

type DayInterviews = Map<string, DatedInterview[]>;

/** The picked day under the grid: its date, then a line per interview, each opening its interview page. */
function PickedDay({ date, items, now }: { date: Date; items: DatedInterview[]; now: Date }) {
  return (
    // A live region, so picking a day reads out what it holds.
    <section
      aria-labelledby="calendar-picked-day"
      aria-live="polite"
      className="flex flex-col gap-1 rounded-control bg-surface px-3.5 py-3 text-sm"
    >
      <p id="calendar-picked-day" className="m-0 font-semibold text-heading">
        {fullDay(date)}
      </p>
      {items.length === 0 ? (
        <p className="m-0 text-body">No interviews this day.</p>
      ) : (
        <ItemGroup>
          {items.map((item) => (
            <PickedInterview key={item.interview.id} item={item} past={new Date(item.interview.at) < now} />
          ))}
        </ItemGroup>
      )}
    </section>
  );
}

/** One interview of the picked day, on one line: its time, title, and company. */
function PickedInterview({ item: { application, interview }, past }: { item: DatedInterview; past: boolean }) {
  return (
    <InterviewItem
      variant="compact"
      href={interviewHref(application.id, interview.id)}
      title={`${time(new Date(interview.at))} · ${interview.title} · ${application.company}`}
      past={past}
    />
  );
}

/** The month grid (five weeks, the usual month) and the picked day while they wait for the browser, sized like the real ones. */
export function CalendarDaysSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3 px-4 pb-4 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-10 w-10" />
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-10 w-10" />
      </div>
      <div className="grid grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex h-5 justify-center pb-1">
            <Skeleton className="h-4 w-7" />
          </div>
        ))}
        {Array.from({ length: 35 }, (_, i) => (
          <div key={i} className="flex h-12 items-center justify-center p-0.5">
            <Skeleton className="size-full" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2 rounded-control bg-surface px-3.5 py-3">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
    </div>
  );
}
