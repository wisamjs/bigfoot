"use client";

import type { ReactNode } from "react";
import { Card } from "@/components/ui";
import { ApplicationList, ApplicationListSkeleton } from "@/features/applications/application-list/application-list";
import { useApplicationsView } from "@/features/applications/filtered-applications/applications-view";
import { NoApplications, NoMatchingApplications } from "@/features/applications/no-applications/no-applications";
import {
  ClearFilter,
  FilterStatus,
  progressLabel,
  ProgressMenu,
  ProgressToggleGroup,
} from "@/features/applications/progress-filter/progress-filter";
import { SortMenu } from "@/features/applications/sort-menu/sort-menu";
import { useGhosted } from "@/features/applications/use-ghosted/use-ghosted";
import { progressCounts, type Application, type Ghosted, type ProgressFilter } from "@/lib/applications";

/**
 * Below `lg` the card opens with a toolbar: the sort menu (on a phone, where the column headers are
 * hidden) and the filter's menu button. Filter and sort are in the URL (useApplicationsView).
 */
export function FilteredApplications({ applications }: { applications: Application[] }) {
  const { progress, sort, setProgress, setSort } = useApplicationsView();
  const ghosted = useGhosted(applications);

  if (applications.length === 0) {
    return (
      <ApplicationsCard label="Applications">
        <NoApplications />
      </ApplicationsCard>
    );
  }

  const counts = progressCounts(applications, ghosted ?? undefined);
  const shown = counts[progress];
  const filter = { progress, counts, onProgress: setProgress };
  const label = progressLabel(progress);

  return (
    <>
      <div className="hidden flex-wrap items-center justify-between gap-4 lg:flex">
        <ProgressToggleGroup {...filter} />
        <FilterStatus {...filter} shown={shown} />
      </div>

      <ApplicationsCard label={`${label} applications`}>
        <div className="flex flex-col p-4 lg:hidden">
          <div className="flex flex-wrap items-center gap-3">
            {applications.length > 1 && <SortMenu sort={sort} onSort={setSort} />}
            <ProgressMenu {...filter} />
          </div>
          {/* Empty while unfiltered: the live region stays, without the gap. */}
          <FilterStatus {...filter} shown={shown} className={progress === "all" ? "" : "mt-3 justify-between"} />
        </div>

        <FilteredList applications={applications} ghosted={ghosted} counts={counts} label={label} />
      </ApplicationsCard>
    </>
  );
}

/**
 * The card's list: the applications the filter shows, or Bigfoot when it matches none. Which are
 * Ghosted waits on the viewer's day, so the Ghosted filter shows skeleton rows until then, not "none match".
 */
function FilteredList({
  applications,
  ghosted,
  counts,
  label,
}: {
  applications: Application[];
  ghosted: Ghosted | null;
  counts: Record<ProgressFilter, number>;
  label: string;
}) {
  const { progress, sort, added, setProgress, setSort } = useApplicationsView();
  if (progress === "ghosted" && ghosted === null) {
    return (
      <div className="pb-2">
        <ApplicationListSkeleton flush />
      </div>
    );
  }
  if (counts[progress] === 0 && progress !== "all") {
    return <NoMatchingApplications label={label} action={<ClearFilter variant="brand" onClear={() => setProgress("all")} />} />;
  }
  return (
    <div className="pb-2">
      <ApplicationList
        applications={applications}
        shown={progress}
        ghosted={ghosted ?? undefined}
        linked
        flush
        sort={sort}
        onSort={setSort}
        marked={added}
      />
      {counts.closed > 0 && progress !== "closed" && <ClosedNotShown count={counts.closed} />}
    </div>
  );
}

/**
 * On wide screens the table's head row opens the card, so it clips its corners and drops the row's
 * top rule; below `lg` the toolbar opens it, and its menus mustn't be clipped.
 */
export function ApplicationsCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card edge="brand" asChild>
      <section aria-label={label} className="flex flex-col lg:overflow-hidden lg:[&_thead_th]:border-t-0">
        {children}
      </section>
    </Card>
  );
}

/** "4 Closed applications aren't shown. Pick Closed to see them." */
function ClosedNotShown({ count }: { count: number }) {
  const one = count === 1;
  return (
    <p className="m-0 px-4 pt-3.5 pb-2 type-meta text-body sm:px-6">
      {count} Closed {one ? "application isn’t" : "applications aren’t"} shown. Pick Closed to see {one ? "it" : "them"}.
    </p>
  );
}
