"use client";

import type { ReactNode } from "react";
import { cn } from "cn";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui";
import { ColumnBars, ColumnLegend } from "@/components/shared";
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

/** Which week, for a screen reader, its table row, and its bar's hover. */
export function weekLabel(week: Week): string {
  return week.current ? "This week" : `Week of ${shortDay(week.start)}`;
}

/** A sent week's applications that had no reply: neither heard back nor too new to tell. */
export function noReply(week: Week): number {
  return week.count - week.heardBack - week.tooNew;
}

/** A week's sentence: which week, how many were sent, and how many heard back, had no reply, or are too new to tell. */
export function weekName(week: Week): string {
  return `${weekLabel(week)}: ${plural(week.count, "application", "applications")}, ${week.heardBack} heard back, ${noReply(week)} no reply, ${week.tooNew} too new to tell`;
}

/** A bar per week, stacked from heard back, no reply, and too new to tell, with its count over it while they're wide enough. */
export function WeekBars({ weeks, label }: { weeks: Week[]; label: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ColumnLegend
        items={[
          { fill: "brand", label: "Heard back" },
          { fill: "muted", label: "No reply" },
          { fill: "dashed", label: "Too new to tell" },
        ]}
      />
      <ColumnBars
        label={label}
        counted={weeks.length <= COUNTED_WEEKS}
        columns={weeks.map((week, i) => ({
          key: week.start.toISOString(),
          segments: [
            { value: week.heardBack, fill: "brand" },
            { value: noReply(week), fill: "muted" },
            { value: week.tooNew, fill: "dashed" },
          ],
          name: weekName(week),
          label: labelled(i, weeks.length) ? week.label : "",
        }))}
      />
    </div>
  );
}

/**
 * How a bar is drawn: the brand's colour, `warning` for the one to watch, or `muted` for the one a
 * brand bar is compared with.
 */
export type BarFill = "brand" | "warning" | "muted";

const BAR_FILL: Record<BarFill, string> = { brand: "bg-brand", warning: "bg-fg-warning", muted: "bg-line-brand-subtle" };

/**
 * One bar: its name, its length (null for none, as when there are too few to tell), its number, and
 * its fill. `spoken` is the sentence a screen reader hears in place of the pieces, when they need one.
 */
export type BarRow = { key: string; label: ReactNode; value: number | null; text: string; fill?: BarFill; spoken?: string };

/**
 * Labelled horizontal bars, one row each: its name, its bar, and its number. A bar's length is its
 * share of `max`, the largest bar's value unless given (100 for percents).
 */
export function BarRows({ rows, label, max: given }: { rows: BarRow[]; label: string; max?: number }) {
  const max = given ?? Math.max(0, ...rows.map((row) => row.value ?? 0));
  return (
    // The names' column is as wide as the longest, up to 9rem, so a category's badge stays on one line.
    <ul aria-label={label} className="m-0 grid list-none grid-cols-[minmax(0,max-content)_minmax(2rem,1fr)_auto] gap-3 p-0">
      {rows.map((row) => (
        <li key={row.key} className="col-span-3 grid grid-cols-subgrid items-center text-sm">
          {row.spoken && <span className="sr-only">{row.spoken}</span>}
          <span aria-hidden={row.spoken ? true : undefined} className="max-w-36 min-w-0 break-words text-heading">
            {row.label}
          </span>
          {row.value === null ? (
            <span aria-hidden={row.spoken ? true : undefined} className="col-span-2 min-w-0 text-body">
              {row.text}
            </span>
          ) : (
            <>
              <span aria-hidden className="h-2.5 min-w-0 overflow-hidden rounded-full bg-surface">
                <span className={cn("block h-full rounded-full", BAR_FILL[row.fill ?? "brand"])} style={{ width: share(row.value, max) }} />
              </span>
              <span
                aria-hidden={row.spoken ? true : undefined}
                className="text-right font-semibold whitespace-nowrap text-heading tabular-nums"
              >
                {row.text}
              </span>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

/** A report's numbers as a table, in place of its bars: a heading per column, a row per bar or week. */
export function ReportTable({ label, head, rows }: { label: string; head: string[]; rows: { key: string; cells: ReactNode[] }[] }) {
  return (
    <Table compact aria-label={label}>
      <TableHeader>
        <TableRow>
          {head.map((heading, i) => (
            <TableHead key={heading} scope="col" className={cn(i > 0 && "text-right")}>
              {heading}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.key}>
            {row.cells.map((cell, i) => (
              <TableCell key={head[i]} className={cn(i > 0 && "text-right tabular-nums")}>
                {cell}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Bars as a two-column table: each bar's name and its number. */
export function barCells(rows: BarRow[]): { key: string; cells: ReactNode[] }[] {
  return rows.map((row) => ({ key: row.key, cells: [row.label, row.text] }));
}
