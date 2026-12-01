"use client";

import { SheetModal } from "@/components/ui";
import { NewApplicationForm, type Kind } from "@/features/applications/new-application-form/new-application-form";
import { UnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";

/**
 * Add application (BIG-283), over the page it was opened from: a dialog on wide screens, a sheet
 * that slides up on a phone. It is the `/applications/new` route, intercepted (src/app/@modal), so
 * every Add application link opens it and Back closes it. Closing it (Close, Escape, a swipe down,
 * the backdrop) goes Back too, after asking in the dialog when anything is typed. `saves` is what its
 * brand button adds: a posting when opened from the postings list or Save posting (BIG-305), else an
 * application.
 */
export function AddApplicationDialog({ saves = "application" }: { saves?: Kind }) {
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
