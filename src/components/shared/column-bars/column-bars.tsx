import type { ReactNode } from "react";
import { cn } from "cn";

// Plain bars rather than a chart library: the chart is a list a screen reader reads as text, and
// every number is printed, as phones can't hover and a dozen bars are too narrow to tap.

export type Column = {
  key: string;
  count: number;
  /** The period still under way, drawn lighter. */
  current: boolean;
  /** The column's sentence for a screen reader and its bar's hover: its period and its count. */
  name: string;
  /** Under the axis; empty to leave a column unlabelled. */
  label: ReactNode;
};

/** How tall a bar is, as a share of the largest. */
function share(value: number, max: number): string {
  return `${max === 0 ? 0 : Math.round((value / max) * 100)}%`;
}

/**
 * A bar per period (Reports' weeks, the journey's months), the current one in a lighter brand
 * colour, each with its count over it when `counted`.
 */
export function ColumnBars({ columns, label, counted = true }: { columns: Column[]; label: string; counted?: boolean }) {
  const max = Math.max(0, ...columns.map((c) => c.count));
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {/* Room over the tallest bar for its count. */}
      <ul aria-label={label} className="m-0 flex h-40 list-none items-end gap-1 border-b border-line-medium p-0 pt-5 sm:gap-2">
        {columns.map((column) => (
          <li key={column.key} className="flex h-full min-w-0 flex-1 items-end">
            <span className="sr-only">{column.name}</span>
            <span
              aria-hidden
              title={column.name}
              style={{ height: share(column.count, max) }}
              className={cn("relative block min-h-1 w-full rounded-t-control", column.current ? "bg-brand/50" : "bg-brand")}
            >
              {counted && column.count > 0 && (
                <span className="absolute inset-x-0 bottom-full mb-0.5 text-center text-xs font-semibold text-heading tabular-nums">
                  {column.count}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      <div aria-hidden className="flex gap-1 sm:gap-2">
        {columns.map((column, i) => (
          // Each label centred under its bar; the last ends at the axis's end, never past the card.
          <span
            key={column.key}
            className={cn(
              "flex min-w-0 flex-1 text-xs whitespace-nowrap text-body",
              i === columns.length - 1 ? "justify-end" : "justify-center",
            )}
          >
            {column.label}
          </span>
        ))}
      </div>
    </div>
  );
}
