"use client";

import { useSearchParams } from "next/navigation";
import { setViewParams } from "@/features/shell";
import { monthParam } from "@/lib/calendar";

/**
 * The calendar's view, kept in its page's URL so Back from another page and a shared link show the
 * same view: the month (`2026-12`), picked day (`2026-12-04`) and, on a phone, whether "Show
 * month" swapped this week's row for the month grid (`calendar=month`). It is the interviews page's
 * (BIG-308): Home had a calendar until its interviews card shortened (BIG-269), and now ignores these.
 */
export const MONTH_PARAM = "month";
export const DAY_PARAM = "day";
export const SHOW_MONTH_PARAM = "calendar";

/**
 * The calendar's month and picked day. Changes replace the history entry rather than add one.
 * `showMonth` left out of setView keeps the phone's choice of week row or month grid as it is.
 */
export function useCalendarView() {
  const params = useSearchParams();

  function setView(start: Date | null, day: string | null, showMonth?: boolean) {
    setViewParams({
      [MONTH_PARAM]: start ? monthParam(start) : null,
      [DAY_PARAM]: day,
      ...(showMonth === undefined ? {} : { [SHOW_MONTH_PARAM]: showMonth ? "month" : null }),
    });
  }

  return {
    month: params.get(MONTH_PARAM),
    day: params.get(DAY_PARAM),
    showMonth: params.get(SHOW_MONTH_PARAM) === "month",
    setView,
  };
}

export type CalendarView = ReturnType<typeof useCalendarView>;
