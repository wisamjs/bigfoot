"use client";

import { useRef, useState, useTransition, type MouseEvent, type ReactNode, type RefObject } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogCloseButton,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog/alert-dialog";
import type { SaveResult } from "@/hooks/use-save-status";

type ConfirmProps = {
  title: string;
  /** What will happen, such as "Stripe, Designer will be deleted. This can’t be undone." */
  children: ReactNode;
  /** The danger button, named for the action: "Delete", "Revoke", "Stop sharing". */
  actionLabel: string;
  /** The danger button while the action runs: "Deleting…". */
  pendingLabel: string;
  action: () => Promise<SaveResult>;
  /**
   * Runs once the action worked; the page closes the dialog here. Leave it out when the action
   * takes the job seeker to another page, as Delete application's does.
   */
  onDone?: () => void;
};

/**
 * Asks before something that can't be undone (delete, revoke, stop sharing), on AlertDialog.
 * Cancel has focus when it opens. The danger button runs `action` and is disabled until it
 * finishes; a failure shows under the message as an alert and the dialog stays open. Escape,
 * Cancel, and the close button call `onClose`; a click on the backdrop does nothing.
 */
export function ConfirmDialog({ open, onClose, ...confirm }: ConfirmProps & { open: boolean; onClose: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent
        // AlertDialog focuses its last Cancel to mount; the close button is one too, so name the button.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          cancelRef.current?.focus({ preventScroll: true });
        }}
      >
        <Confirmation {...confirm} cancelRef={cancelRef} />
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Inside the content, so its error clears when the dialog closes. */
function Confirmation({
  title,
  children,
  actionLabel,
  pendingLabel,
  action,
  onDone,
  cancelRef,
}: ConfirmProps & { cancelRef: RefObject<HTMLButtonElement | null> }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(event: MouseEvent) {
    // The action button closes the dialog by default; it stays open until the action works.
    event.preventDefault();
    startTransition(async () => {
      const result = await action();
      if (result.ok) onDone?.();
      else setError(result.error);
    });
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogCloseButton />
      </AlertDialogHeader>
      <div className="flex flex-col gap-4 pt-6">
        <AlertDialogDescription>{children}</AlertDialogDescription>
        {error && (
          <p role="alert" className="m-0 text-sm text-fg-danger">
            {error}
          </p>
        )}
        <AlertDialogFooter className="mt-2">
          <AlertDialogCancel ref={cancelRef}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={run} disabled={isPending}>
            {isPending ? pendingLabel : actionLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </div>
    </>
  );
}
