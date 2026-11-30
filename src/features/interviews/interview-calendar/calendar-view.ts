"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { rememberView, setViewParams, viewSearch } from "@/features/shell";
import { monthParam } from "@/lib/calendar";

/**
 * The calendar's view, kept in its page's URL so Back from another page and a shared link show the
 * same view: the month (`2026-12`), picked day (`2026-12-04`) and, on a phone, whether "Show
 * month" swapped this week's row for the month grid (`calendar=month`). Home's applications list
 * sort moved to its own page (BIG-252), so a `sort` there is ignored.
 */
export const MONTH_PARAM = "month";
export const DAY_PARAM = "day";
export const SHOW_MONTH_PARAM = "calendar";

const VIEW_PARAMS = [MONTH_PARAM, DAY_PARAM, SHOW_MONTH_PARAM];

/**
 * The page the calendar sits on: Home remembers its view for "← Home" on the other pages
 * (rememberView) each time it changes; the interviews page (BIG-308) has no link back to it, so
 * remembers nothing.
 */
export type CalendarPage = "home" | "interviews";

/**
 * The calendar's month and picked day. Changes replace the history entry rather than add one.
 * `showMonth` left out of setView keeps the phone's choice of week row or month grid as it is.
 */
export function useCalendarView(page: CalendarPage) {
  const params = useSearchParams();
  const search = viewSearch(new URLSearchParams(params.toString()), VIEW_PARAMS);
  useEffect(() => {
    if (page === "home") rememberView("home", search);
  }, [page, search]);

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
