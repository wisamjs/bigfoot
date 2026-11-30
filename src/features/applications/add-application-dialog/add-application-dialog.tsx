"use client";

import { useRouter } from "next/navigation";
import { SheetModal } from "@/components/ui";
import { NewApplicationForm } from "@/features/applications/new-application-form/new-application-form";

/**
 * Add application (BIG-283), over the page it was opened from: a dialog on wide screens, a sheet
 * that slides up on a phone. It is the `/applications/new` route, intercepted (src/app/@modal), so
 * every Add application link opens it and Back closes it. Closing it any other way (Close, Escape,
 * a swipe down, the backdrop) goes Back too, which asks first when anything is typed.
 */
export function AddApplicationDialog() {
  const router = useRouter();
  return (
    <SheetModal open onClose={() => router.back()} title="Add application">
      <NewApplicationForm />
    </SheetModal>
  );
}
