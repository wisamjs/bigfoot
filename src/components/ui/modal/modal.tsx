"use client";

import type { ReactNode } from "react";
import { Dialog, dialogClasses, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog/dialog";

/**
 * modals.md: a centred dialog, for short tasks such as Link ready or Change passcode. A dialog
 * that asks before something that can't be undone is a ConfirmDialog. Escape, the Close button and a click on
 * the backdrop all ask to close.
 */
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      {/* No description: the title names the dialog and its content explains itself. */}
      <DialogContent showCloseButton={false} aria-describedby={undefined}>
        <div className={dialogClasses.header}>
          <DialogTitle>{title}</DialogTitle>
          <DialogCloseButton />
        </div>
        {children}
      </DialogContent>
    </Dialog>
  );
}
