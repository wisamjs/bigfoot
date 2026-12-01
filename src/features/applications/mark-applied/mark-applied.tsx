"use client";

import { Send } from "lucide-react";
import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { markAppliedAction, markAppliedAndOpenAction } from "@/app/applications/actions";
import { Button, DatePicker, Field, invalidProps, Modal, showToast } from "@/components/ui";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import type { Posting } from "@/lib/applications";
import { applicationHref } from "@/lib/routes";
import { applicationErrors } from "@/lib/validation";

/**
 * Where Mark applied is pressed, which says where the job seeker goes once it is saved:
 * - `list`: the postings list. The row leaves it, and a toast says "Applied to <company>", whose Open
 *   opens the new application's page.
 * - `page`: the posting's own page, which goes on to the new application's page.
 */
type MarkAppliedPlace = "list" | "page";

/**
 * Mark applied (GLOSSARY.md, posting): asks when the job seeker applied, today (theirs) unless they
 * change it, then turns the posting into an In progress application applied that day (BIG-305). It
 * never goes back. A failed save stays in the dialog, beside its button. On a phone the button spans
 * its row, under the posting's details.
 */
export function MarkApplied({ posting, place }: { posting: Pick<Posting, "id" | "company" | "title">; place: MarkAppliedPlace }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)} className="max-sm:w-full">
        <Send className="size-4" aria-hidden />
        Mark applied
        <span className="sr-only">
          : {posting.company}, {posting.title}
        </span>
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="When did you apply?">
        {/* Only while open, so each time it opens the date starts on today again. */}
        {open && <AppliedOn posting={posting} place={place} onClose={() => setOpen(false)} />}
      </Modal>
    </>
  );
}

function AppliedOn({
  posting,
  place,
  onClose,
}: {
  posting: Pick<Posting, "id" | "company" | "title">;
  place: MarkAppliedPlace;
  onClose: () => void;
}) {
  const id = `${useId()}-applied_on`;
  const [appliedOn, setAppliedOn] = useState(todayLocal);
  const [problem, setProblem] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save() {
    // Checked as the server checks it, so a blank date is named before anything is sent.
    const found = applicationErrors({ applied_on: appliedOn }, { creating: false }).applied_on;
    setProblem(found);
    if (found) {
      document.getElementById(id)?.focus();
      return;
    }
    startTransition(async () => {
      // From the posting page this goes on to the application's page, and only returns on a failure.
      const result = await (place === "page" ? markAppliedAndOpenAction : markAppliedAction)(posting.id, appliedOn);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onClose();
      if (place === "list") announceApplied(posting);
    });
  }

  return (
    <div className="flex flex-col gap-4 pt-6">
      <p className="m-0 type-body break-words text-body">
        {posting.company}, {posting.title}, moves to your applications. You can change the date later in its details.
      </p>
      <Field id={id} label="Applied" required error={problem}>
        <DatePicker
          id={id}
          label="Applied"
          value={appliedOn}
          onChange={(value) => {
            setAppliedOn(value);
            setProblem(undefined);
          }}
          {...invalidProps(`${id}-error`, problem)}
        />
      </Field>
      {error && (
        <p role="alert" className="m-0 text-sm text-fg-danger">
          {error}
        </p>
      )}
      <div className="mt-2 flex justify-end gap-3 border-t border-line pt-4 max-sm:flex-col-reverse max-sm:items-stretch">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save} disabled={isPending}>
          {isPending ? "Saving…" : "Mark applied"}
        </Button>
      </div>
    </div>
  );
}

/** "Applied to Northwind Labs", the title under it, and Open, which opens the new application's page. */
function announceApplied({ id, company, title }: Pick<Posting, "id" | "company" | "title">) {
  showToast({
    title: `Applied to ${company}`,
    description: title,
    action: (
      <Button asChild variant="secondary" size="sm">
        <Link href={applicationHref(id)}>
          Open<span className="sr-only"> {company}</span>
        </Link>
      </Button>
    ),
  });
}
