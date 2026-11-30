"use client";

import { Skeleton, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSortButton } from "@/components/ui";
import type { NextRow } from "@/components/shared";
import {
  ApplicationRow,
  locationCellClasses,
  nextCellClasses,
  progressCellClasses,
} from "@/features/applications/application-row/application-row";
import {
  APPLICATION_SORT_LABELS,
  getApplicationGroups,
  sortApplications,
  type Application,
  type ApplicationListRow,
  type ApplicationSort,
  type ProgressFilter,
} from "@/lib/applications";

// Also draws the landing page's decorative list (src/features/landing/hero/hero.tsx): after a
// layout change, check docs/screenshots/landing.png too.

type Props = {
  applications: Application[];
  /** Which applications show (BIG-252): In progress ones and Offers by default. */
  shown?: ProgressFilter;
  /** Makes each row a link to its application's page. */
  linked?: boolean;
  /** Render as a decorative picture (landing page) instead of readable content. */
  decorative?: boolean;
  /** Draw the table edge to edge inside a card (the applications page's) instead of in a frame of its own. */
  flush?: boolean;
  /**
   * Sorts the rows (BIG-209), and with `onSort` makes each column header (from `sm` up) a button
   * that sorts by it. Without one, rows are in their progress groups (Interview scheduled, Next round · date TBD,
   * Waiting, Offer, then Done), as the landing page shows them.
   */
  sort?: ApplicationSort;
  onSort?: (sort: ApplicationSort) => void;
  /** The id of the application just added (BIG-283), whose row is marked. */
  marked?: string | null;
};

/**
 * The applications list: one table, a row per application `shown`, in `sort` order, or in their
 * progress groups.
 */
export function ApplicationList({
  applications,
  shown = "all",
  linked = false,
  decorative = false,
  flush = false,
  sort,
  onSort,
  marked,
}: Props) {
  const rows = listRows(applications, shown, sort);
  const a11y = decorative ? decorativeProps(rows) : {};
  const row = rowKind(decorative, linked);

  if (rows.length === 0) {
    return (
      <p className={`m-0 rounded-control bg-surface p-6 text-center text-sm text-body ${flush ? "mx-4 sm:mx-6" : ""}`}>
        Open applications show up here, ordered by whether an interview is booked.
      </p>
    );
  }

  return (
    <div className={`flex flex-col gap-3 ${decorative ? "rounded-card text-left shadow-2xl" : ""}`} {...a11y}>
      <Table flush={flush} compact>
        <ColumnHeads sort={sort} onSort={onSort} />
        <TableBody>
          {rows.map(({ application, group }) => (
            <ApplicationRow key={application.id} job={application} group={group} row={row} marked={application.id === marked} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function listRows(applications: Application[], shown: ProgressFilter, sort: ApplicationSort | undefined): ApplicationListRow[] {
  if (sort) return sortApplications(applications, { sort, shown });
  return getApplicationGroups(applications, { shown }).flatMap((group) =>
    group.applications.map((application) => ({ application, group })),
  );
}

type SortProps = { sort?: ApplicationSort; onSort?: (sort: ApplicationSort) => void };

/**
 * The column headers, from `sm` up. On a phone each row stacks into its first cell, so the head row
 * isn't shown and has nothing to focus: sorting there is the Sort menu's job (BIG-259).
 */
function ColumnHeads({ sort, onSort }: SortProps) {
  return (
    <TableHeader className="max-sm:hidden">
      <tr>
        <ColumnHead column="application" sort={sort} onSort={onSort} />
        <ColumnHead column="progress" className={progressCellClasses} sort={sort} onSort={onSort} />
        <ColumnHead column="next" className={nextCellClasses} sort={sort} onSort={onSort} />
        <ColumnHead column="location" className={locationCellClasses} sort={sort} onSort={onSort} />
        <TableHead scope="col">
          <span className="sr-only">Opens the application</span>
        </TableHead>
      </tr>
    </TableHeader>
  );
}

/**
 * A column's header. With `onSort`, a button that sorts the table by the column; the column it is
 * sorted by shows an arrow and tells screen readers through aria-sort.
 */
function ColumnHead({ column, className, sort, onSort }: { column: ApplicationSort; className?: string } & SortProps) {
  const label = APPLICATION_SORT_LABELS[column];
  if (!onSort) {
    return (
      <TableHead scope="col" className={className}>
        {label}
      </TableHead>
    );
  }
  const active = sort === column;
  return (
    <TableHead scope="col" className={className} aria-sort={active ? "ascending" : undefined}>
      <TableSortButton active={active} onClick={() => onSort(column)}>
        {label}
      </TableSortButton>
    </TableHead>
  );
}

/** Makes the landing page's list one labelled picture instead of readable content. */
/** What each row is: a picture (decorative), a link, or plain. */
function rowKind(decorative: boolean, linked: boolean): NextRow {
  if (decorative) return "picture";
  return linked ? "link" : "plain";
}

function decorativeProps(rows: ApplicationListRow[]) {
  const labels = [...new Set(rows.map((row) => row.group.label))];
  return { role: "img" as const, "aria-label": `Applications ordered as ${labels.join(", ")}` };
}

/** The applications table while it loads: its header and four rows in skeleton shapes. */
export function ApplicationListSkeleton({ flush = false }: { flush?: boolean }) {
  return (
    <div aria-hidden>
      <Table flush={flush} compact>
        <ColumnHeads />
        <TableBody>
          {[0, 1, 2, 3].map((row) => (
            <TableRow key={row}>
              <TableCell>
                <Skeleton className="my-0.5 h-4 w-28" />
                <Skeleton className="mt-1 h-3 w-36" />
              </TableCell>
              <TableCell className={progressCellClasses}>
                <Skeleton className="h-3 w-24" />
              </TableCell>
              <TableCell className={nextCellClasses}>
                <Skeleton className="h-5 w-24" />
              </TableCell>
              <TableCell className={locationCellClasses}>
                <Skeleton className="h-4 w-32" />
              </TableCell>
              <TableCell>
                <Skeleton className="size-4" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
