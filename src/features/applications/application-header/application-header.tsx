"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Alert, AlertDescription, Button, DropdownMenuSeparator, MoreMenu, MoreMenuItem, SaveStatus } from "@/components/ui";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useSaveStatus } from "@/hooks/use-save-status";
import { useToday } from "@/hooks/use-today";
import { DeleteApplicationDialog, DeletePostingDialog } from "@/features/applications/application-dialogs/application-dialogs";
import { REOPEN } from "@/features/applications/close-changes/close-changes";
import { MarkApplied } from "@/features/applications/mark-applied/mark-applied";
import { CloseDialog } from "@/features/applications/close-dialog/close-dialog";
import { CloseAsNoResponse } from "@/features/applications/close-as-no-response/close-as-no-response";
import { SampleBadge, UNSCHEDULED_PILL } from "@/components/shared";
import { ShortDay } from "@/features/applications/application-when/application-when";
import {
  applicationProgress,
  calendarDaysBetween,
  locationText,
  parseDay,
  type Application,
  type Posting,
  waitLabel,
  type Progress,
} from "@/lib/applications";
import { ghostedDays, plural, type UsualWait } from "@/lib/reports";
import { useAppActions } from "@/features/shell";

type Pill = { pill: string; dot: string };

/** The progress badge's colours: its dot and its pill. */
const WARNING: Pill = { pill: "border-line-warning-subtle bg-warning-soft text-fg-warning", dot: "bg-fg-warning" };

const PROGRESS_TONE: Record<Progress["id"], Pill> = {
  waiting: WARNING,
  ghosted: WARNING,
  // Applied and Next round · date TBD: neutral, neither warning nor blue.
  applied: UNSCHEDULED_PILL,
  unscheduled: UNSCHEDULED_PILL,
  scheduled: { pill: "border-tone-blue-line bg-tone-blue text-tone-blue-fg", dot: "bg-tone-blue-fg" },
  offer: { pill: "border-line-success-subtle bg-success-soft text-fg-success-strong", dot: "bg-fg-success-strong" },
  closed: { pill: "border-tone-gray-line bg-tone-gray text-tone-gray-fg", dot: "bg-tone-gray-fg" },
};

/**
 * Close… on an Active application, or Edit outcome… on a Closed one, opens the Close dialog; on a phone it
 * folds into ⋯. A Closed application's ⋯ holds Reopen. A Ghosted one, past the job seeker's `usual`
 * wait (worked out by the page from every application), asks under it whether to close it as No response.
 */
export function ApplicationHeader({ app, usual }: { app: Application; usual: UsualWait }) {
  const { updateApplicationAction } = useAppActions();
  const tracker = useSaveStatus();
  const [deleting, setDeleting] = useState(false);
  const [closing, setClosing] = useState(false);
  const today = useToday();
  const ghosted = today ? ghostedDays(app, usual, today) : null;
  const closeLabel = app.status === "closed" ? "Edit outcome…" : "Close…";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <HeadingText app={app} />
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
            <ProgressBadge app={app} ghosted={ghosted} />
            <div className="flex items-center gap-3">
              {/* On a phone it is ⋯'s first item instead. */}
              <div className="hidden sm:block">
                <Button variant="secondary" onClick={() => setClosing(true)}>
                  {closeLabel}
                </Button>
              </div>
              <MoreMenu label={`More actions, ${app.company}`}>
                <PhoneCloseItem label={closeLabel} onSelect={() => setClosing(true)} />
                {app.status === "closed" && (
                  <>
                    <MoreMenuItem onSelect={() => void tracker.run(() => updateApplicationAction(app.id, REOPEN))}>
                      <RotateCcw aria-hidden />
                      Reopen
                    </MoreMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DeleteItem deleting="application" onDelete={() => setDeleting(true)} />
              </MoreMenu>
            </div>
          </div>
          <SaveStatus status={tracker.status} label="Status" onRetry={tracker.retry} />
        </div>
        <DeleteApplicationDialog app={app} open={deleting} onClose={() => setDeleting(false)} />
        <CloseDialog
          app={app}
          open={closing}
          onConfirm={(changes) => tracker.run(() => updateApplicationAction(app.id, changes))}
          onClose={() => setClosing(false)}
        />
      </div>
      {ghosted !== null && <NoReply app={app} days={ghosted} />}
    </div>
  );
}

/** Under a Ghosted application's header: how long it has had no reply, and the way to close it. */
function NoReply({ app, days }: { app: Application; days: number }) {
  return (
    <Alert variant="warning" className="flex-col sm:flex-row sm:items-center sm:justify-between">
      <AlertDescription>
        <p>No reply in {plural(days, "day", "days")}. Close as No response?</p>
      </AlertDescription>
      <CloseAsNoResponse app={app} size="sm" className="max-sm:w-full" />
    </Alert>
  );
}

/**
 * A posting has no status choices: Mark applied is the one way on, to the application's page. On a
 * phone Mark applied stays out of ⋯, full width under the rest.
 */
export function PostingHeader({ posting }: { posting: Posting }) {
  const [deleting, setDeleting] = useState(false);
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <HeadingText app={posting} />
      <div className="flex flex-wrap items-center gap-3 max-sm:w-full">
        <div className="max-sm:mr-auto">
          <StatusPill tone={UNSCHEDULED_PILL}>
            {/* One flex item, so the pill's gap doesn't widen the space before the date. */}
            <span>
              Saved <ShortDay at={posting.created_at} />
            </span>
          </StatusPill>
        </div>
        <div className="max-sm:order-last max-sm:basis-full">
          <MarkApplied posting={posting} place="page" />
        </div>
        <MoreMenu label={`More actions, ${posting.company}`}>
          <DeleteItem deleting="posting" onDelete={() => setDeleting(true)} />
        </MoreMenu>
      </div>
      <DeletePostingDialog posting={posting} open={deleting} onClose={() => setDeleting(false)} />
    </div>
  );
}

/** The company, then its role and location, and a sample's badge. */
function HeadingText({ app }: { app: Pick<Application, "company" | "title" | "location" | "office_days" | "is_sample"> }) {
  const location = locationText(app);
  return (
    <div className="min-w-0">
      <h1 className="m-0 type-page-title break-words text-heading">{app.company}</h1>
      <p className="m-0 mt-2 type-lead break-words text-body">
        {app.title}
        {location && ` · ${location}`}
      </p>
      {app.is_sample && (
        <div className="mt-2">
          <SampleBadge />
        </div>
      )}
    </div>
  );
}

/** Where the application stands, as a pill; `ghosted` is a Ghosted one's days since applying. */
function ProgressBadge({ app, ghosted }: { app: Application; ghosted: number | null }) {
  const progress = applicationProgress(app, ghosted !== null);
  return (
    <StatusPill tone={PROGRESS_TONE[progress.id]}>
      {progress.id === "ghosted" ? (
        waitLabel("ghosted", ghosted)
      ) : progress.id === "waiting" || progress.id === "applied" ? (
        <WaitLabel group={progress.id} since={app.waiting_since} />
      ) : (
        progress.label
      )}
    </StatusPill>
  );
}

function StatusPill({ tone, children }: { tone: Pill; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${tone.pill}`}>
      <span aria-hidden className={`size-2 rounded-full ${tone.dot}`} />
      {children}
    </span>
  );
}

/** The Applied or Waiting label with its days, counted in the viewer's time zone once the page is in the browser. */
function WaitLabel({ group, since }: { group: "waiting" | "applied"; since: string | null }) {
  const today = useToday();
  return <>{waitLabel(group, since && today ? calendarDaysBetween(parseDay(since), today) : null)}</>;
}

/** In ⋯ on a phone, Close… or Edit outcome…, which is a button beside ⋯ on wider screens. */
function PhoneCloseItem({ label, onSelect }: { label: string; onSelect: () => void }) {
  // Only read while the menu is open, so the server's guess never shows.
  const wide = useMediaQuery("(min-width: 640px)");
  if (wide) return null;
  return (
    <>
      <MoreMenuItem opensDialog onSelect={onSelect}>
        {label}
      </MoreMenuItem>
      <DropdownMenuSeparator />
    </>
  );
}

/** ⋯'s Delete application, or Delete posting, which asks first in its dialog. */
function DeleteItem({ deleting, onDelete }: { deleting: "application" | "posting"; onDelete: () => void }) {
  return (
    <MoreMenuItem variant="destructive" opensDialog onSelect={onDelete}>
      <Trash2 aria-hidden />
      Delete {deleting}
    </MoreMenuItem>
  );
}
