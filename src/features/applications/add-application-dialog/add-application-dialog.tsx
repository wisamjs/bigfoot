"use client";

import { useSearchParams } from "next/navigation";
import { SheetModal } from "@/components/ui";
import { NewApplicationForm } from "@/features/applications/new-application-form/new-application-form";
import { UnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";
import { SAVE_PARAM } from "@/lib/routes";

/**
 * The intercepted `/applications/new` route (src/app/@modal): every Add application link opens it,
 * and closing it goes Back, asking first when anything is typed. `?save=posting` saves a posting.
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
