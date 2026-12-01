"use client";

import { useSearchParams } from "next/navigation";
import { SheetModal } from "@/components/ui";
import { NewApplicationForm } from "@/features/applications/new-application-form/new-application-form";
import { UnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";
import { SAVE_PARAM } from "@/lib/routes";

/**
 * Add application (BIG-283), over the page it was opened from: a dialog on wide screens, a sheet
 * that slides up on a phone. It is the `/applications/new` route, intercepted (src/app/@modal), so
 * every Add application link opens it and Back closes it. Closing it (Close, Escape, a swipe down,
 * the backdrop) goes Back too, after asking in the dialog when anything is typed. Its brand button
 * saves a posting when opened from the postings list or Save posting (`?save=posting`, BIG-305), and
 * adds an application otherwise.
 */
export function AddApplicationDialog() {
  const saves = useSearchParams().get(SAVE_PARAM) === "posting" ? "posting" : "application";
  return (
    <UnsavedChanges>
      {({ prompt, back }) => (
        <SheetModal open onClose={back} title="Add application">
          {prompt}
          <NewApplicationForm saves={saves} />
        </SheetModal>
      )}
    </UnsavedChanges>
  );
}
