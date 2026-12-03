"use client";

import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui";
import { ColumnBars } from "@/components/shared";
import { plural, type Week } from "@/lib/reports";
import { shortDay } from "@/lib/format";

// Plain bars rather than a chart library: each chart is a list a screen reader reads as text, and
// every number is printed, as phones can't hover and a dozen bars are too narrow to tap. The weeks'
// columns are the shared ColumnBars, which the journey's months use too.

/** How long a bar is, as a share of the largest. */
function share(value: number, max: number): string {
  return `${max === 0 ? 0 : Math.round((value / max) * 100)}%`;
}

/** At most about four labels under the axis, so they fit at 320 px: every few weeks, and always this week. */
function labelled(index: number, total: number): boolean {
  const every = Math.ceil(total / 4);
  return index === total - 1 || (total - 1 - index) % every === 0;
}

/** Past a quarter's weeks, the bars are too narrow for a count over each; the table has them. */
const COUNTED_WEEKS = 13;

/** A week's name for a screen reader, its table row, and its bar's hover: which week, and how many were sent. */
export function weekName(week: Week): string {
  return `${week.current ? "This week" : `Week of ${shortDay(week.start)}`}: ${plural(week.count, "application", "applications")}`;
}

/** A bar per week, this week's lighter, each with its count over it while they're wide enough. */
export function WeekBars({ weeks, label }: { weeks: Week[]; label: string }) {
  return (
    <ColumnBars
      label={label}
      counted={weeks.length <= COUNTED_WEEKS}
      columns={weeks.map((week, i) => ({
        key: week.start.toISOString(),
        count: week.count,
        current: week.current,
        name: weekName(week),
        label: labelled(i, weeks.length) ? week.label : "",
      }))}
    />
  );
}

export type BarRow = { key: string; label: ReactNode; value: number; text: string };

/**
 * Labelled horizontal bars, one row each: its name, its bar, and its number. `fading` lightens each
 * bar after the first, for steps that narrow, as from applying to Offer.
 */
export function BarRows({ rows, label, fading = false }: { rows: BarRow[]; label: string; fading?: boolean }) {
  const max = Math.max(0, ...rows.map((row) => row.value));
  return (
    <ul aria-label={label} className="m-0 grid list-none grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] gap-3 p-0">
      {rows.map((row, i) => (
        <li key={row.key} className="col-span-3 grid grid-cols-subgrid items-center text-sm">
          <span className="min-w-0 break-words text-heading">{row.label}</span>
          <span aria-hidden className="h-2.5 min-w-0 overflow-hidden rounded-full bg-surface">
            <span
              className="block h-full rounded-full bg-brand"
              style={{ width: share(row.value, max), opacity: fading ? 1 - i * 0.12 : 1 }}
            />
          </span>
          <span className="text-right font-semibold whitespace-nowrap text-heading tabular-nums">{row.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** A report's numbers as a two-column table, in place of its bars. */
export function ReportTable({ label, head, rows }: { label: string; head: [string, string]; rows: BarRow[] }) {
  return (
    <Table compact aria-label={label}>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">{head[0]}</TableHead>
          <TableHead scope="col" className="text-right">
            {head[1]}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell>{row.label}</TableCell>
            <TableCell className="text-right tabular-nums">{row.text}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
