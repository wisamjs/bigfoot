import type { ReactNode } from "react";
import { cn } from "cn";
import { Skeleton } from "@/components/ui";

// One heading row for every group of interviews (Home, the interviews page, the journey, and the
// application page), so a change to how a group reads is made once.

/** A heading's level: 3 under a card's title, 2 under a page's h1. */
export type InterviewGroupLevel = 2 | 3;

/**
 * How the group is set off from what is above it. `ruled: "wide"` draws the line only from sm up, for
 * a group right under its card's header on a phone; `padded` sits in a card that pads its content.
 */
type Placement = { padded?: false; ruled?: boolean | "wide" } | { padded: true; ruled?: never };

/** The heading row: the heading on the left, the count on its right. The skeleton draws the same row. */
const rowClasses = "flex items-baseline justify-between gap-3 pb-2";

/** The edge group's inset heading row, and its rule. */
function edgeClasses(ruled: boolean | "wide") {
  return {
    section: ruled === "wide" ? "border-line sm:border-t" : ruled && "border-t border-line",
    row: cn("px-4 pt-4 sm:px-6", ruled === "wide" && "max-sm:pt-0"),
  };
}

const paddedClasses = {
  section: "mt-5 border-t border-line pt-5 first:mt-0 first:border-t-0 first:pt-0",
  row: "",
};

/**
 * A group of interviews: its heading, an optional count on its right ("3 interviews", from
 * `interviewCount`), and its list under them.
 */
export function InterviewGroup({
  id,
  title,
  count,
  level = 3,
  children,
  ...placement
}: {
  id: string;
  title: string;
  count?: string;
  level?: InterviewGroupLevel;
  children: ReactNode;
} & Placement) {
  const classes = placement.padded ? paddedClasses : edgeClasses(placement.ruled ?? false);
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section aria-labelledby={id} className={cn(classes.section)}>
      <div className={cn(rowClasses, classes.row)}>
        <Heading id={id} className="m-0 type-eyebrow text-body">
          {title}
        </Heading>
        {count !== undefined && <span className="type-meta text-body">{count}</span>}
      </div>
      {children}
    </section>
  );
}

/** An edge group while it waits for the browser: its heading and count as skeletons, over `children`. */
export function InterviewGroupSkeleton({ ruled = false, children }: { ruled?: boolean; children: ReactNode }) {
  const classes = edgeClasses(ruled);
  return (
    <div aria-hidden className={cn(classes.section)}>
      <div className={cn(rowClasses, classes.row)}>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-20" />
      </div>
      {children}
    </div>
  );
}
