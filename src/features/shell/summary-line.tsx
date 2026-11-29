import { Fragment } from "react";
import type { SummaryCount } from "@/lib/applications";

/**
 * The line under the Applications page’s heading (BIG-252, applicationsSummary), the counts that
 * aren’t zero, Offers in the success colour: "12 In Progress · 1 Offer · 4 Done". Nothing when
 * every count is zero.
 */
export function SummaryLine({ counts }: { counts: SummaryCount[] }) {
  if (counts.length === 0) return null;
  return (
    <p className="m-0 text-body">
      {counts.map(({ id, text }, index) => (
        <Fragment key={id}>
          {index > 0 && <span aria-hidden> · </span>}
          <span className={id === "offers" ? "font-medium text-fg-success-strong" : undefined}>{text}</span>
        </Fragment>
      ))}
    </p>
  );
}
