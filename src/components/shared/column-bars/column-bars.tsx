import type { ReactNode } from "react";
import { cn } from "cn";

// Plain bars rather than a chart library: the chart is a list a screen reader reads as text, and
// every number is printed, as phones can't hover and a dozen bars are too narrow to tap.

/**
 * How a part of a bar is drawn: `brand`, `brand-faded` for a period still under way, `muted` for a
 * second series beside the brand, and `dashed`, an outline, for what can't be told yet.
 */
export type SegmentFill = "brand" | "brand-faded" | "muted" | "dashed";

export type Segment = { value: number; fill: SegmentFill };

export type Column = {
  key: string;
  /** The bar's parts, bottom first, each fill once; the count over it is their sum. */
  segments: Segment[];
  /** The column's sentence for a screen reader and its bar's hover: its period and its numbers. */
  name: string;
  /** Under the axis; empty to leave a column unlabelled. */
  label: ReactNode;
};

const FILL: Record<SegmentFill, string> = {
  brand: "bg-brand",
  "brand-faded": "bg-brand/50",
  muted: "bg-line-brand-subtle",
  dashed: "border-2 border-dashed border-body-subtle",
};

function total(column: Column): number {
  return column.segments.reduce((sum, segment) => sum + segment.value, 0);
}

/** How tall a bar is, as a share of the largest. */
function share(value: number, max: number): string {
  return `${max === 0 ? 0 : Math.round((value / max) * 100)}%`;
}

/**
 * A bar per period (Reports' weeks, the journey's months), each stacked from its segments, with its
 * count over it when `counted`. An empty column keeps a sliver of its first segment's fill on the axis.
 * `short` for a few columns in a narrow card, such as the interviews page's Your load.
 */
export function ColumnBars({
  columns,
  label,
  counted = true,
  short = false,
}: {
  columns: Column[];
  label: string;
  counted?: boolean;
  short?: boolean;
}) {
  const max = Math.max(0, ...columns.map(total));
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {/* Room over the tallest bar for its count. */}
      <ul
        aria-label={label}
        className={cn("m-0 flex list-none items-end gap-1 border-b border-line-medium p-0 pt-5 sm:gap-2", short ? "h-24" : "h-40")}
      >
        {columns.map((column) => {
          const count = total(column);
          return (
            <li key={column.key} className="flex h-full min-w-0 flex-1 items-end">
              <span className="sr-only">{column.name}</span>
              <span
                aria-hidden
                title={column.name}
                style={{ height: share(count, max) }}
                className={cn(
                  "relative flex min-h-1 w-full flex-col-reverse rounded-t-control",
                  count === 0 && FILL[column.segments[0].fill],
                )}
              >
                {column.segments.map(
                  (segment) =>
                    segment.value > 0 && (
                      <span
                        key={segment.fill}
                        style={{ flexGrow: segment.value }}
                        className={cn(
                          "block basis-0",
                          FILL[segment.fill],
                          segment === column.segments.findLast((s) => s.value > 0) && "rounded-t-control",
                        )}
                      />
                    ),
                )}
                {counted && count > 0 && (
                  <span className="absolute inset-x-0 bottom-full mb-0.5 text-center text-xs font-semibold text-heading tabular-nums">
                    {count}
                  </span>
                )}
              </span>
            </li>
          );
        })}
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

/** A key to a chart's segment fills: a swatch and its name each. */
export function ColumnLegend({ items }: { items: { fill: SegmentFill; label: string }[] }) {
  return (
    <ul aria-hidden className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 type-meta text-body">
      {items.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-1.5">
          <span className={cn("size-3 shrink-0 rounded-sm", FILL[item.fill])} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
