"use client";

import { ConfirmDialog } from "@/components/ui";
import type { SaveResult } from "@/hooks/use-save-status";
import { hasInterviewNotes, type Application, type Interview, type Posting } from "@/lib/applications";
import { shortDay } from "@/lib/format";
import { useAppActions } from "@/features/shell";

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
  const { deleteApplicationAction } = useAppActions();
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title="Delete application?"
      actionLabel="Delete"
      pendingLabel="Deleting…"
      action={() => deleteApplicationAction(app.id)}
    >
      <span className="font-medium text-heading">
        {app.company}, {app.title}
      </span>{" "}
      will be deleted. This can’t be undone.
    </ConfirmDialog>
  );
}

/** The Delete posting? dialog, for a posting the job seeker has given up on. On success the action redirects. */
export function DeletePostingDialog({
  posting,
  open,
  onClose,
}: {
  posting: Pick<Posting, "id" | "company" | "title">;
  open: boolean;
  onClose: () => void;
}) {
  const { deletePostingAction } = useAppActions();
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title="Delete posting?"
      actionLabel="Delete"
      pendingLabel="Deleting…"
      action={() => deletePostingAction(posting.id)}
    >
      <span className="font-medium text-heading">
        {posting.company}, {posting.title}
      </span>{" "}
      will be deleted. This can’t be undone.
    </ConfirmDialog>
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
  if (!interview) return null;
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title="Delete interview?"
      actionLabel="Delete"
      pendingLabel="Deleting…"
      action={() => onConfirm(interview)}
      onDone={() => onDeleted(interview)}
    >
      <span className="font-medium text-heading">
        {interview.title}
        {interview.at !== null && ` on ${shortDay(new Date(interview.at))}`}
      </span>{" "}
      will be deleted{withNotes(interview)}. This can’t be undone.
    </ConfirmDialog>
  );
}
