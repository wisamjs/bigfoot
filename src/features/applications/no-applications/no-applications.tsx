import type { ReactNode } from "react";
import { EmptyAddApplicationLink } from "@/features/applications/empty-add-application-link/empty-add-application-link";
import { ClipboardBigfoot, EmptyState, MagnifierBigfoot } from "@/components/shared";

/**
 * No applications yet, in the applications page's card and in Home's place of its cards (BIG-269):
 * what the list is for, and a way to add the first one.
 */
export function NoApplications() {
  return (
    <EmptyState
      illustration={<ClipboardBigfoot className="h-auto w-75 max-w-full" />}
      heading="Your search starts here"
      level={2}
      action={<EmptyAddApplicationLink>Add your first application</EmptyAddApplicationLink>}
    >
      Add each role as you apply. Bigfoot keeps every application and what’s next for it in one place, until you find yours.
    </EmptyState>
  );
}

/** No postings yet (BIG-305), in the postings list's card: what it holds, and Save posting. */
export function NoPostings() {
  return (
    <EmptyState
      illustration={<ClipboardBigfoot className="h-auto w-75 max-w-full" />}
      heading="No postings yet"
      level={2}
      action={<EmptyAddApplicationLink saves="posting" />}
    >
      Postings you save show up here.
    </EmptyState>
  );
}

/**
 * A progress filter that matches nothing (BIG-252), which only a stale URL can pick, as the filter
 * leaves out values with no applications: "No Waiting applications right now", and `action`, Clear
 * filter. Ruled below `lg`, under the card's toolbar.
 */
export function NoMatchingApplications({ label, action }: { label: string; action: ReactNode }) {
  return (
    <EmptyState
      illustration={<MagnifierBigfoot className="h-auto w-65 max-w-full" />}
      heading={`No ${label} applications right now`}
      level={2}
      ruled="narrow"
      action={action}
    >
      Nothing you’re tracking matches this filter. Clear it to see your applications.
    </EmptyState>
  );
}
