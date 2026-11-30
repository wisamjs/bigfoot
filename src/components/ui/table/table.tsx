"use client";

import { ArrowDown } from "lucide-react";
import { createContext, use, useMemo, type ComponentProps } from "react";
import { cn } from "cn";

/**
 * tables.md: a table in a card-coloured frame of its own that scrolls sideways when it doesn't fit,
 * or `flush`, edge to edge inside a Card, its head row tinted to stand apart from the card. Rows are
 * divided by their cells' top borders, since a border on a <tr> doesn't draw in border-separate,
 * which the frame's rounded corners need.
 *
 * `compact` packs the cells tighter for a table of many short columns (the applications list); a
 * flush compact table lines its first and last columns up with the card's heading, and draws a
 * rule above its head row to part it from the toolbar above.
 *
 * Each cell picks its own padding from the table's look, so a cell's `className` overrides it.
 */
type Look = { flush: boolean; compact: boolean };

const TableLookContext = createContext<Look>({ flush: false, compact: false });
/** Whether a cell is in the head row: a column header there is shorter than a row header below. */
const InHeadContext = createContext(false);

type TableProps = ComponentProps<"table"> &
  Partial<Look> & {
    /**
     * Names the frame of a table that can scroll sideways, such as on a phone: the frame becomes a
     * region a keyboard can focus and scroll. Leave it off a table that always fits.
     */
    scrollLabel?: string;
  };

function Table({ className, flush = false, compact = false, scrollLabel, ...props }: TableProps) {
  const look = useMemo(() => ({ flush, compact }), [flush, compact]);
  const scrolls = scrollLabel ? ({ role: "region", "aria-label": scrollLabel, tabIndex: 0 } as const) : {};
  return (
    <TableLookContext value={look}>
      <div
        data-slot="table-container"
        className={cn(
          "relative w-full",
          !flush && "overflow-x-auto rounded-card border border-line bg-card",
          scrollLabel && "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        )}
        {...scrolls}
      >
        <table data-slot="table" className={cn("w-full border-separate border-spacing-0 text-left", className)} {...props} />
      </div>
    </TableLookContext>
  );
}

function TableHeader({ className, ...props }: ComponentProps<"thead">) {
  const { flush } = use(TableLookContext);
  return (
    <InHeadContext value>
      <thead
        data-slot="table-header"
        className={cn("type-eyebrow", flush ? "bg-card-strong text-body" : "bg-surface text-heading", className)}
        {...props}
      />
    </InHeadContext>
  );
}

function TableBody(props: ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" {...props} />;
}

/** A row, with a rule above it. */
function TableRow({ className, ...props }: ComponentProps<"tr">) {
  return <tr data-slot="table-row" className={cn("[&>*]:border-t [&>*]:border-line", className)} {...props} />;
}

/** The padding every cell starts from, for the table's look and whether the cell is in the head row. */
function cellPadding({ flush, compact }: Look, inHead: boolean) {
  if (!compact) return cn("px-4 sm:px-6", inHead ? "py-3" : "py-4");
  if (!flush) return "px-2 py-3 sm:px-3";
  return cn("px-2 first:pl-4 last:pr-2 sm:px-3 sm:first:pl-6 sm:last:pr-4", inHead ? "py-2.5" : "py-3");
}

/** A column header in the head row, or with `scope="row"`, the cell that names its row. */
function TableHead({ className, ...props }: ComponentProps<"th">) {
  const look = use(TableLookContext);
  const inHead = use(InHeadContext);
  return (
    <th
      data-slot="table-head"
      className={cn(
        "text-left align-middle",
        cellPadding(look, inHead),
        // The rule parting a flush compact table's head row from the toolbar above it.
        look.flush && look.compact && inHead && "border-t border-line",
        className,
      )}
      {...props}
    />
  );
}

function TableCell({ className, ...props }: ComponentProps<"td">) {
  return <td data-slot="table-cell" className={cn("align-middle", cellPadding(use(TableLookContext), false), className)} {...props} />;
}

/**
 * A column header's button that sorts the table by its column, inside a `<TableHead aria-sort>`.
 * The `active` column's label darkens and an arrow follows it; the arrow keeps its room on every
 * column, so the labels don't move when the sort changes. 44px to touch on a coarse pointer.
 */
function TableSortButton({ active, className, children, ...props }: Omit<ComponentProps<"button">, "type"> & { active: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "-mx-1 inline-flex cursor-pointer items-center gap-1 rounded-control px-1 uppercase transition-colors hover:text-heading focus-visible:outline-2 focus-visible:outline-brand pointer-coarse:min-h-11",
        active && "text-heading",
        className,
      )}
      {...props}
    >
      {children}
      <ArrowDown aria-hidden className={cn("size-3.5", !active && "invisible")} />
    </button>
  );
}

function TableCaption(props: ComponentProps<"caption">) {
  return <caption data-slot="table-caption" {...props} />;
}

export { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow, TableSortButton };
