"use client";

import { ChevronDown, Ellipsis, Trash2 } from "lucide-react";
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { updateApplicationAction } from "@/app/applications/actions";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  SaveStatus,
} from "@/components/ui";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useSaveStatus } from "@/hooks/use-save-status";
import { useToday } from "@/hooks/use-today";
import { DeleteApplicationDialog, DeletePostingDialog } from "@/features/applications/application-dialogs/application-dialogs";
import { StatusMenuItems, type StatusChange } from "@/features/applications/change-status-menu/change-status-menu";
import { MarkApplied } from "@/features/applications/mark-applied/mark-applied";
import { MarkDoneDialog, type MarkDoneAsking } from "@/features/applications/mark-done-dialog/mark-done-dialog";
import { SampleBadge, UNSCHEDULED_PILL } from "@/components/shared";
import { ShortDay } from "@/features/applications/application-when/application-when";
import {
  applicationProgress,
  calendarDaysBetween,
  interviewsToAsk,
  locationText,
  parseDay,
  type Application,
  type Posting,
  type Progress,
} from "@/lib/applications";

type Pill = { pill: string; dot: string };

/** The progress badge's colours: its dot and its pill. */
const PROGRESS_TONE: Record<Progress["id"], Pill> = {
  waiting: { pill: "border-line-warning-subtle bg-warning-soft text-fg-warning", dot: "bg-fg-warning" },
  // Next round · date TBD (BIG-221): neutral, neither warning nor blue.
  unscheduled: UNSCHEDULED_PILL,
  scheduled: { pill: "border-tone-blue-line bg-tone-blue text-tone-blue-fg", dot: "bg-tone-blue-fg" },
  offer: { pill: "border-line-success-subtle bg-success-soft text-fg-success-strong", dot: "bg-fg-success-strong" },
  done: { pill: "border-tone-gray-line bg-tone-gray text-tone-gray-fg", dot: "bg-tone-gray-fg" },
};

/**
 * The application page's heading (BIG-174): the company, its role and location, and on the right
 * where it stands (its progress badge), Mark done… (the Change status choices) and ⋯, which holds
 * Delete application. On a phone, Mark done… folds into ⋯. Marking an In progress application Done
 * with Unscheduled interviews, or ones dated after now, first asks whether each happened (the Mark
 * done dialog, BIG-222); otherwise the pick saves at once.
 */
export function ApplicationHeader({ app }: { app: Application }) {
  const tracker = useSaveStatus();
  const [deleting, setDeleting] = useState(false);
  const [asking, setAsking] = useState<MarkDoneAsking | null>(null);

  function change(picked: StatusChange) {
    // "Dated after now" is worked out as the outcome is picked; the server checks it again.
    const interviews = picked.status === "done" ? interviewsToAsk(app, new Date()) : [];
    if (interviews.length > 0) setAsking({ change: picked, interviews });
    else void tracker.run(() => updateApplicationAction(app.id, picked));
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <HeadingText app={app} />
      <div className="flex flex-col items-start gap-2 sm:items-end">
        <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
          <ProgressBadge app={app} />
          <div className="flex items-center gap-3">
            <MarkDoneMenu app={app} onPick={change} />
            <MoreMenu
              company={app.company}
              phoneItems={(focusMenu) => (
                <StatusMenuItems
                  app={app}
                  onPick={(picked) => {
                    focusMenu();
                    change(picked);
                  }}
                />
              )}
              onDelete={() => setDeleting(true)}
            />
          </div>
        </div>
        <SaveStatus status={tracker.status} label="Status" onRetry={tracker.retry} />
      </div>
      <DeleteApplicationDialog app={app} open={deleting} onClose={() => setDeleting(false)} />
      <MarkDoneDialog
        app={app}
        asking={asking}
        onConfirm={(changes) => tracker.run(() => updateApplicationAction(app.id, changes))}
        onClose={() => setAsking(null)}
      />
    </div>
  );
}

/**
 * A posting's heading (BIG-304): the company, its role and location, and on the right "Saved Nov 29"
 * where an application's progress would be, Mark applied where Mark done… is, and ⋯ with Delete
 * posting. It has no status choices: Mark applied is the one way on, to the application's page. On a
 * phone Mark applied stays out of ⋯, full width under the rest (BIG-305).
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
        <MoreMenu company={posting.company} deleting="posting" onDelete={() => setDeleting(true)} />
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

/** Where the application stands, as a pill: "Waiting · 5 days", "Interview scheduled", "Offer", "Done · Rejected". */
export function ProgressBadge({ app }: { app: Application }) {
  const progress = applicationProgress(app);
  return (
    <StatusPill tone={PROGRESS_TONE[progress.id]}>
      {progress.label}
      {progress.id === "waiting" && <WaitingDays since={app.waiting_since} />}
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

/** " · 5 days" of waiting, counted in the viewer's time zone once the page is in the browser. */
function WaitingDays({ since }: { since: string | null }) {
  const today = useToday();
  if (!since || !today) return null;
  const days = Math.max(0, calendarDaysBetween(parseDay(since), today));
  return <> · {days === 1 ? "1 day" : `${days} days`}</>;
}

/** "Mark done…" (or "Change status…" once Done): the Change status choices, on wide screens. */
function MarkDoneMenu({ app, onPick }: { app: Application; onPick: (change: StatusChange) => void }) {
  // The menu opens inside the page's main landmark, not at the end of <body>.
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <div ref={setContainer} className="relative hidden sm:block">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button ref={triggerRef} variant="secondary">
            {app.status === "done" ? "Change status…" : "Mark done…"}
            <ChevronDown className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" container={container}>
          <StatusMenuItems app={app} onPick={(change) => pickFrom(triggerRef, change, onPick)} />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/**
 * Hands a pick on, with focus first on the menu's button: a pick that opens the Mark done dialog
 * returns focus there when it closes, not to the menu item, which goes.
 */
function pickFrom(triggerRef: RefObject<HTMLButtonElement | null>, change: StatusChange, onPick: (change: StatusChange) => void) {
  triggerRef.current?.focus();
  onPick(change);
}

/**
 * ⋯: Delete application, and on a phone `phoneItems` (the Change status choices) above it, which
 * call `focusMenu` before a pick so focus has somewhere to return when the menu closes.
 */
function MoreMenu({
  company,
  deleting = "application",
  phoneItems,
  onDelete,
}: {
  company: string;
  /** What Delete deletes: the application, or a posting (BIG-304). */
  deleting?: "application" | "posting";
  phoneItems?: (focusMenu: () => void) => ReactNode;
  onDelete: () => void;
}) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Only read while the menu is open, so the server's guess never shows.
  const wide = useMediaQuery("(min-width: 640px)");
  return (
    <div ref={setContainer} className="relative">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button ref={triggerRef} variant="secondary" className="px-3" aria-label={`More actions, ${company}`}>
            <Ellipsis className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" container={container}>
          {!wide && phoneItems && (
            <>
              {phoneItems(() => triggerRef.current?.focus())}
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => {
              // The dialog returns focus to what had it when it opened: ⋯, not this item, which goes.
              triggerRef.current?.focus();
              onDelete();
            }}
          >
            <Trash2 aria-hidden />
            Delete {deleting}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
