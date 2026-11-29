"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { dayKey, monthWeeks, type CalendarDay } from "@/lib/calendar";
import { fullDay, longWeekday, monthYear, shortWeekday } from "@/lib/format";

/**
 * What a calendar puts in one of its days: a dot in a colour of its own (a background class, say
 * "bg-brand"), and words that finish the day's name for screen readers ("2 Interviews"). A day
 * with a mark is tinted.
 */
export type DayMark = { dot: string; label: string };

/** Days that can be picked: the picked one's key (YYYY-MM-DD) and what picking a day does. */
export type DayPicking = { picked: string; onPick: (key: string) => void };

type DaysProps = {
  /** The marked days, by key; days left out are plain. */
  marks: Map<string, DayMark>;
  /** Today, outlined. */
  today: Date;
  /** Without it the days are read-only, not controls. */
  picking?: DayPicking;
};

/**
 * A month as a calendar (BIG-239): its name between the previous and next arrows, read out as it
 * changes, then its weeks, Monday first, under their weekdays. The dashboard's and the Journey's
 * Interviews calendars draw their months with it, and keep only what they put in a day (`marks`).
 * Today is outlined. With `picking`, each day of the month is a button and the picked one is filled
 * with the brand colour; without it the days are read-only. The neighbouring months' days fill out
 * the first and last weeks, quieter, and are skipped by screen readers.
 */
export function MonthGrid({
  id,
  month,
  onStep,
  ...days
}: DaysProps & {
  /** Prefixes the month name's id, which names the grid. */
  id: string;
  /** The first day of the month shown. */
  month: Date;
  /** Goes a month back (-1) or on (1). */
  onStep: (step: -1 | 1) => void;
}) {
  const nameId = `${id}-month`;
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <button type="button" className={arrowClasses} onClick={() => onStep(-1)}>
          <ChevronLeft className="size-[18px]" aria-hidden />
          <span className="sr-only">Previous month</span>
        </button>
        <h3 id={nameId} aria-live="polite" className="m-0 text-base font-semibold text-heading">
          {monthYear(month)}
        </h3>
        <button type="button" className={arrowClasses} onClick={() => onStep(1)}>
          <ChevronRight className="size-[18px]" aria-hidden />
          <span className="sr-only">Next month</span>
        </button>
      </div>
      <DayGrid weeks={monthWeeks(month)} labelledBy={nameId} {...days} />
    </>
  );
}

/**
 * Weeks of day tiles under their weekdays: the body of MonthGrid, or on its own a single week, as
 * the dashboard's phone row of this week (BIG-195). Named by `label`, or by the element `labelledBy`.
 */
export function DayGrid({
  weeks,
  labelledBy,
  label,
  marks,
  today,
  picking,
}: DaysProps & { weeks: CalendarDay[][] } & ({ labelledBy: string; label?: never } | { label: string; labelledBy?: never })) {
  const todayKey = dayKey(today);
  return (
    <table
      aria-labelledby={labelledBy}
      aria-label={label}
      // Days to pick reach into the card's padding on a phone, so each is a 44px touch target.
      className={`table-fixed border-collapse ${picking ? "-mx-2 w-[calc(100%+1rem)] sm:mx-0 sm:w-full" : "w-full"}`}
    >
      <thead>
        <tr>
          {weeks[0].map((d) => (
            <th key={d.key} scope="col" className="pb-1 text-xs font-semibold text-body">
              <abbr title={longWeekday(d.date)} className="no-underline">
                {shortWeekday(d.date)}
              </abbr>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week[0].key}>
            {week.map((day) => (
              <DayCell
                key={day.key}
                day={day}
                mark={day.inMonth ? marks.get(day.key) : undefined}
                isToday={day.key === todayKey}
                picking={day.inMonth ? picking : undefined}
              />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A day's tile: tinted when marked, outlined today, filled with the brand colour when picked, quieter outside the month. */
function tileClasses({ marked, isToday, isPicked, inMonth }: { marked: boolean; isToday: boolean; isPicked: boolean; inMonth: boolean }) {
  const base = "flex h-full flex-col items-center justify-center gap-1 rounded-control border text-sm font-medium transition-colors";
  if (isPicked) return `${base} border-transparent bg-brand font-bold text-on-brand`;
  const fill = marked ? "bg-card-strong" : "";
  const border = isToday ? "border-line-brand" : "border-transparent";
  const text = inMonth ? "text-heading" : "font-normal text-body";
  return `${base} ${fill} ${border} ${text}`;
}

function DayCell({
  day,
  mark,
  isToday,
  picking,
}: {
  day: CalendarDay;
  mark: DayMark | undefined;
  isToday: boolean;
  /** Left out for a read-only day, and for the neighbouring months' days, which aren't picked from this month. */
  picking: DayPicking | undefined;
}) {
  const isPicked = picking?.picked === day.key;
  const name = mark ? `${fullDay(day.date)}, ${mark.label}` : fullDay(day.date);
  const tile = (
    <span aria-hidden className={tileClasses({ marked: Boolean(mark), isToday, isPicked, inMonth: day.inMonth })}>
      {day.date.getDate()}
      {/* An empty dot keeps every day's number at the same height. */}
      <span className={`size-1.5 rounded-full ${mark ? (isPicked ? "bg-on-brand" : mark.dot) : ""}`} />
    </span>
  );

  if (!day.inMonth) {
    return <td className="h-12 p-0.5">{tile}</td>;
  }
  if (!picking) {
    return (
      <td aria-current={isToday ? "date" : undefined} className="h-12 p-0.5">
        {tile}
        <span className="sr-only">{name}</span>
      </td>
    );
  }
  return (
    <td aria-current={isToday ? "date" : undefined} className="h-12 p-0">
      <button
        type="button"
        aria-pressed={isPicked}
        aria-label={name}
        className="group block h-12 w-full cursor-pointer p-0.5 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand [&:hover>span]:border-line-brand-subtle"
        onClick={() => picking.onPick(day.key)}
      >
        {tile}
      </button>
    </td>
  );
}

// The month arrows: ghost buttons, tinted on hover.
const arrowClasses =
  "grid size-10 cursor-pointer place-items-center rounded-control text-heading transition-colors hover:bg-card-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
