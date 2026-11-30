"use client";

import { Send } from "lucide-react";
import { updateApplicationAction } from "@/app/applications/actions";
import { Button, SaveStatus } from "@/components/ui";
import { useSaveStatus } from "@/hooks/use-save-status";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import type { ShortlistedApplication } from "@/lib/applications";

/**
 * Mark applied (GLOSSARY.md, status; BIG-285): one click makes a Shortlisted application In
 * progress, applied today (the viewer's), which the Details card can change afterwards. It never
 * goes back. Its save status sits beside it, and a failed save offers Retry. Once saved, the page
 * re-renders with the application applied, so the button goes with it.
 */
export function MarkApplied({ app }: { app: Pick<ShortlistedApplication, "id" | "company" | "title"> }) {
  const tracker = useSaveStatus();
  function markApplied() {
    if (tracker.saving) return;
    void tracker.run(() => updateApplicationAction(app.id, { status: "in_progress", applied_on: todayLocal() }));
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" size="sm" onClick={markApplied} aria-disabled={tracker.saving || undefined}>
        <Send className="size-4" aria-hidden />
        Mark applied
        <span className="sr-only">
          : {app.company}, {app.title}
        </span>
      </Button>
      <SaveStatus status={tracker.status} label="Mark applied" onRetry={tracker.retry} />
    </div>
  );
}
