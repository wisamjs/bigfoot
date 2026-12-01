import { Suspense } from "react";
import { AddApplicationDialog } from "@/features/applications";

// Add application followed from any page: /applications/new, intercepted, opens as a
// dialog over that page instead of leaving it. Opened directly, ../../../applications/new redirects.
// `?save=posting` makes Save posting its brand button; the dialog reads it in the browser,
// so it opens in the same render as the click and focus goes back to the + on closing.
export default function Page() {
  return (
    <Suspense>
      <AddApplicationDialog />
    </Suspense>
  );
}
