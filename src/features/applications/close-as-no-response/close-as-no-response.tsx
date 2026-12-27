"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { CloseDialog } from "@/features/applications/close-dialog/close-dialog";
import type { Application } from "@/lib/applications";
import { useAppActions } from "@/features/shell";

type Look = { variant: "link"; size?: never } | { variant?: "secondary"; size?: "sm" | "md" };

/**
 * Close as No response, for a Ghosted application (GLOSSARY.md): it opens the Close dialog on No offer
 * with the cause No response, so the job seeker confirms. Bigfoot never closes an application by itself.
 * A `link` in a card's row, or a `secondary` button, which alone takes a size.
 */
export function CloseAsNoResponse({ app, className, ...look }: { app: Application; className?: string } & Look) {
  const { updateApplicationAction } = useAppActions();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        {...look}
        className={className}
        aria-label={`Close as No response, ${app.company}`}
        onClick={() => setOpen(true)}
      >
        Close as No response
      </Button>
      {open && (
        <CloseDialog
          app={app}
          cause="no_response"
          open
          onConfirm={(changes) => updateApplicationAction(app.id, changes)}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
