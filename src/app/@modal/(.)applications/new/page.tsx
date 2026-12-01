import { Suspense } from "react";
import { AddApplicationDialog } from "@/features/applications";

// Intercepts /applications/new so Add application opens as a dialog over the current page;
// opened directly, ../../../applications/new redirects. The dialog reads `?save=posting` in the
// browser, so it opens in the same render as the click and focus returns to the + on closing.
export default function Page() {
  return (
    <Suspense>
      <AddApplicationDialog />
    </Suspense>
  );
}
