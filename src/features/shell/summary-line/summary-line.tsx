import { Fragment, type ReactNode } from "react";
import type { SummaryCount } from "@/lib/applications";

/**
 * The line under the applications page’s heading (applicationsSummary), the counts that
 * aren’t zero, Offers in the success colour, then `end` when given: "12 Active · 1 Offer · 4 Closed
 * · Reports". It wraps between items, never inside one. Nothing when every count is zero.
 */
export function SummaryLine({ counts, end }: { counts: SummaryCount[]; end?: ReactNode }) {
  if (counts.length === 0) return null;
  const items = [
    ...counts.map(({ id, text }) => ({
      id,
      item: <span className={id === "offers" ? "font-medium text-fg-success-strong" : undefined}>{text}</span>,
    })),
    ...(end ? [{ id: "end", item: end }] : []),
  ];
  return (
    <p className="m-0 text-body">
      {/* Each separator is kept with the item after it, so a link at the end stays in a run of text,
          an inline link with no touch target of its own (a11y-checks.mts). */}
      {items.map(({ id, item }, index) => (
        <Fragment key={id}>
          {index > 0 && " "}
          <span className="whitespace-nowrap">
            {index > 0 && <span aria-hidden>· </span>}
            {item}
          </span>
        </Fragment>
      ))}
    </p>
  );
}
