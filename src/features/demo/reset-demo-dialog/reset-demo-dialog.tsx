"use client";

import { ConfirmDialog } from "@/components/ui";

/** Reset Demo's question, from the banner and the avatar's menu: on Reset, fresh made-up data. */
export function ResetDemoDialog({ open, onClose, onReset }: { open: boolean; onClose: () => void; onReset: () => void }) {
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title="Reset the Demo?"
      actionLabel="Reset Demo"
      pendingLabel="Resetting…"
      action={async () => {
        onReset();
        return { ok: true };
      }}
      onDone={onClose}
    >
      Your changes in the Demo will be replaced with fresh made-up data. This can’t be undone.
    </ConfirmDialog>
  );
}
