import type { ReactNode } from "react";
import { EmptyAddApplicationLink } from "@/features/applications/empty-add-application-link/empty-add-application-link";
import { ClipboardBigfoot, MagnifierBigfoot } from "@/components/shared";

/**
 * No applications yet, in the applications page's card and in Home's place of its cards (BIG-269):
 * what the list is for, and a way to add the first one.
 */
export function NoApplications() {
  return (
    <EmptyApplications
      bigfoot={<ClipboardBigfoot className="h-auto w-75 max-w-full" />}
      heading="Your search starts here"
      action={<EmptyAddApplicationLink>Add your first application</EmptyAddApplicationLink>}
    >
      Add each role as you apply. Bigfoot keeps every application and what’s next for it in one place, until you find yours.
    </EmptyApplications>
  );
}

/** No postings yet (BIG-305), in the postings list's card: what it holds, and Save posting. */
export function NoPostings() {
  return (
    <EmptyApplications
      bigfoot={<ClipboardBigfoot className="h-auto w-75 max-w-full" />}
      heading="No postings yet"
      action={<EmptyAddApplicationLink saves="posting" />}
    >
      Postings you save show up here.
    </EmptyApplications>
  );
}

/**
 * A progress filter that matches nothing (BIG-252), which only a stale URL can pick, as the filter
 * leaves out values with no applications: "No Waiting applications right now", and `action`, Clear
 * filter.
 */
export function NoMatchingApplications({ label, action, className }: { label: string; action: ReactNode; className?: string }) {
  return (
    <EmptyApplications
      className={className}
      bigfoot={<MagnifierBigfoot className="h-auto w-65 max-w-full" />}
      heading={`No ${label} applications right now`}
      action={action}
    >
      Nothing you’re tracking matches this filter. Clear it to see your applications.
    </EmptyApplications>
  );
}

/**
 * An empty list in its card: Bigfoot, a heading, a line, and one call to action, centred where the
 * table would be. `className` draws a rule above it, under the card's toolbar.
 */
function EmptyApplications({
  bigfoot,
  heading,
  action,
  className = "",
  children,
}: {
  className?: string;
  bigfoot: ReactNode;
  heading: string;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`flex flex-col items-center gap-4 px-6 pt-10 pb-14 text-center ${className}`}>
      {bigfoot}
      <div className="flex max-w-prose flex-col gap-2">
        <h2 className="m-0 type-section text-heading">{heading}</h2>
        <p className="m-0 type-body text-body">{children}</p>
      </div>
      {action}
    </div>
  );
}
