"use client";

import { Send } from "lucide-react";
import { markAppliedAction } from "@/app/applications/actions";
import { Button, SaveStatus } from "@/components/ui";
import { useSaveStatus } from "@/hooks/use-save-status";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import type { Posting } from "@/lib/applications";

/**
 * Mark applied (GLOSSARY.md, posting): one click turns a posting into an In progress application,
 * applied today (the viewer's), which the Details card can change afterwards. It never goes back.
 * Its save status sits beside it, and a failed save offers Retry. Once saved, the page re-renders
 * with the application in the posting's place, so the button goes with it.
 */
export function MarkApplied({ posting }: { posting: Pick<Posting, "id" | "company" | "title"> }) {
  const tracker = useSaveStatus();
  function markApplied() {
    if (tracker.saving) return;
    void tracker.run(() => markAppliedAction(posting.id, todayLocal()));
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" size="sm" onClick={markApplied} aria-disabled={tracker.saving || undefined}>
        <Send className="size-4" aria-hidden />
        Mark applied
        <span className="sr-only">
          : {posting.company}, {posting.title}
        </span>
      </Button>
      <SaveStatus status={tracker.status} label="Mark applied" onRetry={tracker.retry} />
    </div>
  );
}
