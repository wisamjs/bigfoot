"use client";

import { useState, useTransition, type ReactNode } from "react";
import { deleteApplicationAction, deletePostingAction } from "@/app/applications/actions";
import { Button, Modal } from "@/components/ui";
import type { SaveResult } from "@/hooks/use-save-status";
import { hasInterviewNotes, type Application, type Interview, type Posting } from "@/lib/applications";
import { shortDay } from "@/lib/format";

/**
 * The body of every Delete dialog: says what will be deleted, and deletes only once confirmed.
 * Cancel has focus when it opens. A failure stays in the dialog, beside Delete.
 * `onConfirm` does the delete; `onDeleted` runs after it worked (Delete application needs no
 * `onDeleted`, because its action takes the job seeker to Home).
 */
export function DeleteConfirmation({
  children,
  onConfirm,
  onCancel,
  onDeleted,
}: {
  children: ReactNode;
  onConfirm: () => Promise<SaveResult>;
  onCancel: () => void;
  onDeleted?: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const result = await onConfirm();
      if (result.ok) onDeleted?.();
      else setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-4 pt-6">
      <p className="m-0 type-body text-body">{children}</p>
      {error && (
        <p role="alert" className="m-0 text-sm text-fg-danger">
          {error}
        </p>
      )}
      <div className="mt-2 flex justify-end gap-3 border-t border-line pt-4">
        <Button
          onClick={onCancel}
          // eslint-disable-next-line jsx-a11y/no-autofocus -- opening a delete dialog moves focus to its safe choice (WAI-ARIA dialog pattern).
          autoFocus
          variant="secondary"
        >
          Cancel
        </Button>
        <Button onClick={remove} disabled={isPending} variant="danger">
          {isPending ? "Deleting…" : "Delete"}
        </Button>
      </div>
    </div>
  );
}

/** The Delete application? dialog. On success the action redirects, so only a failure shows. */
export function DeleteApplicationDialog({
  app,
  open,
  onClose,
}: {
  app: Pick<Application, "id" | "company" | "title">;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Delete application?">
      <DeleteConfirmation onConfirm={() => deleteApplicationAction(app.id)} onCancel={onClose}>
        <span className="font-medium text-heading">
          {app.company}, {app.title}
        </span>{" "}
        will be deleted. This can’t be undone.
      </DeleteConfirmation>
    </Modal>
  );
}

/** The Delete posting? dialog (BIG-304), for a posting the job seeker has given up on. On success the action redirects. */
export function DeletePostingDialog({
  posting,
  open,
  onClose,
}: {
  posting: Pick<Posting, "id" | "company" | "title">;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Delete posting?">
      <DeleteConfirmation onConfirm={() => deletePostingAction(posting.id)} onCancel={onClose}>
        <span className="font-medium text-heading">
          {posting.company}, {posting.title}
        </span>{" "}
        will be deleted. This can’t be undone.
      </DeleteConfirmation>
    </Modal>
  );
}

/** ", with its interview notes", ", with its prep notes" or both; nothing when it has neither. */
function withNotes(interview: Interview) {
  const held = [hasInterviewNotes(interview) && "interview notes", interview.prep_notes && "prep notes"].filter(Boolean);
  return held.length ? `, with its ${held.join(" and ")}` : "";
}

/**
 * The Delete interview? dialog, for the interview being deleted (null while closed). It names the
 * interview by title and date, and warns about its interview notes and prep notes when it has any.
 */
export function DeleteInterviewDialog({
  interview,
  onConfirm,
  onClose,
  onDeleted,
}: {
  interview: Interview | null;
  onConfirm: (interview: Interview) => Promise<SaveResult>;
  onClose: () => void;
  onDeleted: (interview: Interview) => void;
}) {
  return (
    <Modal open={interview !== null} onClose={onClose} title="Delete interview?">
      {interview && (
        <DeleteConfirmation onConfirm={() => onConfirm(interview)} onCancel={onClose} onDeleted={() => onDeleted(interview)}>
          <span className="font-medium text-heading">
            {interview.title}
            {interview.at !== null && ` on ${shortDay(new Date(interview.at))}`}
          </span>{" "}
          will be deleted{withNotes(interview)}. This can’t be undone.
        </DeleteConfirmation>
      )}
    </Modal>
  );
}
