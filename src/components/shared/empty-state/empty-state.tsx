import type { ReactNode } from "react";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui";

/**
 * Bigfoot's one empty state, so every card's empty state shares its spacing and type. The heading's
 * level follows the page's outline: 2 or 3 in a card, and 1 only for a page.
 */
type EmptyStateProps = {
  /** A Bigfoot illustration, sized by its className. */
  illustration: ReactNode;
  heading: string;
  /** The line under the heading. */
  children: ReactNode;
  /** The call to action, and anything under it. */
  action?: ReactNode;
  ruled?: boolean | "narrow";
} & ({ size?: "card"; level: 2 | 3 } | { size: "page"; level: 1 | 2 | 3 });

const HEADINGS = { 1: "h1", 2: "h2", 3: "h3" } as const;

export function EmptyState({ illustration, heading, children, action, ruled = false, size = "card", level }: EmptyStateProps) {
  const Heading = HEADINGS[level];
  return (
    <Empty size={size} ruled={ruled}>
      <EmptyMedia>{illustration}</EmptyMedia>
      <EmptyHeader>
        <EmptyTitle asChild>
          <Heading>{heading}</Heading>
        </EmptyTitle>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
      {action != null && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}
