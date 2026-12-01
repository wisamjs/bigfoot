"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { ADDED_PARAM, PROGRESS_PARAM } from "@/lib/routes";
import { rememberView, setViewParams, viewSearch } from "@/features/shell";
import { parseApplicationSort, parseProgressFilter, type ApplicationSort, type ProgressFilter } from "@/lib/applications";

/**
 * The applications list's view (BIG-252), kept in its URL: the progress filter (`progress=waiting`)
 * and the sort (`sort=next`, BIG-209). All and the progress sort leave no param, and an unknown value
 * reads as the default. A shared link opens the same view, and each change is remembered for the
 * "Applications" link back from an application page.
 */
const SORT_PARAM = "sort";

const VIEW_PARAMS = [PROGRESS_PARAM, SORT_PARAM];

export type ApplicationsView = {
  progress: ProgressFilter;
  sort: ApplicationSort;
  /** The application just added (BIG-283), whose row is marked: `added=<id>`, never remembered as part of the view. */
  added: string | null;
  /** Picks a filter, keeping the sort. Each pick is a history entry, so Back and Forward step through them. */
  setProgress: (progress: ProgressFilter) => void;
  /** Picks a sort, keeping the filter, in place of the current history entry. */
  setSort: (sort: ApplicationSort) => void;
};

export function useApplicationsView(): ApplicationsView {
  const params = useSearchParams();
  const search = viewSearch(new URLSearchParams(params.toString()), VIEW_PARAMS);
  useEffect(() => rememberView("applications", search), [search]);
  return {
    progress: parseProgressFilter(params.get(PROGRESS_PARAM)),
    sort: parseApplicationSort(params.get(SORT_PARAM)),
    added: addedOf(params),
    setProgress: (progress) => setViewParams({ [PROGRESS_PARAM]: progress === "all" ? null : progress }, { push: true }),
    setSort: (sort) => setViewParams({ [SORT_PARAM]: sort === "progress" ? null : sort }),
  };
}

/**
 * The application just added (BIG-283), or posting just saved (BIG-304), whose row is marked in the
 * applications list or the postings list (BIG-305): `added=<id>`.
 */
export function useAddedApplication(): string | null {
  return addedOf(useSearchParams());
}

function addedOf(params: Pick<URLSearchParams, "get">): string | null {
  return params.get(ADDED_PARAM);
}
