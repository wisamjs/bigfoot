"use client";

import { useSearchParams } from "next/navigation";
import { setViewParams } from "@/features/shell";

/** The interviews page's lists (BIG-308): those still ahead, or those over. */
export const INTERVIEWS_SHOWN = ["coming-up", "completed"] as const;
export type InterviewsShown = (typeof INTERVIEWS_SHOWN)[number];

const SHOW_PARAM = "show";

/** `?show=completed` as the list it names; Coming up, the default, for anything else. */
export function parseInterviewsShown(value: string | null): InterviewsShown {
  return value === "completed" ? "completed" : "coming-up";
}

/**
 * Which list the interviews page shows, kept in its URL (`show=completed`; Coming up leaves no
 * param), so a shared link opens the same list and Back from an interview page returns to it. Each
 * pick is a history entry, so Back and Forward step through them, as the applications page's
 * progress filter does.
 */
export function useInterviewsShown(): [InterviewsShown, (shown: InterviewsShown) => void] {
  const shown = parseInterviewsShown(useSearchParams().get(SHOW_PARAM));
  const setShown = (next: InterviewsShown) => setViewParams({ [SHOW_PARAM]: next === "completed" ? next : null }, { push: true });
  return [shown, setShown];
}
