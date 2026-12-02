"use client";

import { ChevronDown, Trash2 } from "lucide-react";
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { updateApplicationAction } from "@/app/applications/actions";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  MoreMenu,
  MoreMenuItem,
  SaveStatus,
} from "@/components/ui";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useSaveStatus } from "@/hooks/use-save-status";
import { useToday } from "@/hooks/use-today";
import { DeleteApplicationDialog, DeletePostingDialog } from "@/features/applications/application-dialogs/application-dialogs";
import { StatusMenuItems, type StatusChange } from "@/features/applications/status-menu-items/status-menu-items";
import { MarkApplied } from "@/features/applications/mark-applied/mark-applied";
import { CloseDialog, type CloseAsking } from "@/features/applications/close-dialog/close-dialog";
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
  waitLabel,
  type Progress,
} from "@/lib/applications";

type Pill = { pill: string; dot: string };

/** The progress badge's colours: its dot and its pill. */
const PROGRESS_TONE: Record<Progress["id"], Pill> = {
  waiting: { pill: "border-line-warning-subtle bg-warning-soft text-fg-warning", dot: "bg-fg-warning" },
  // Applied and Next round · date TBD: neutral, neither warning nor blue.
  applied: UNSCHEDULED_PILL,
  unscheduled: UNSCHEDULED_PILL,
  scheduled: { pill: "border-tone-blue-line bg-tone-blue text-tone-blue-fg", dot: "bg-tone-blue-fg" },
  offer: { pill: "border-line-success-subtle bg-success-soft text-fg-success-strong", dot: "bg-fg-success-strong" },
  closed: { pill: "border-tone-gray-line bg-tone-gray text-tone-gray-fg", dot: "bg-tone-gray-fg" },
};

/**
 * On a phone, Close… folds into ⋯. Closing an Active application with Unscheduled
 * interviews, or ones dated after now, first asks whether each happened (the Close dialog).
 */
export function ApplicationHeader({ app }: { app: Application }) {
  const tracker = useSaveStatus();
  const [deleting, setDeleting] = useState(false);
  const [asking, setAsking] = useState<CloseAsking | null>(null);

  function change(picked: StatusChange) {
    // Which interviews are dated after now is worked out at the pick; the server checks it again.
    const interviews = picked.status === "closed" ? interviewsToAsk(app, new Date()) : [];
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
            <StatusMenu app={app} onPick={change} />
            <MoreMenu label={`More actions, ${app.company}`}>
              <PhoneStatusItems app={app} onPick={change} />
              <DeleteItem deleting="application" onDelete={() => setDeleting(true)} />
            </MoreMenu>
          </div>
        </div>
        <SaveStatus status={tracker.status} label="Status" onRetry={tracker.retry} />
      </div>
      <DeleteApplicationDialog app={app} open={deleting} onClose={() => setDeleting(false)} />
      <CloseDialog
        app={app}
        asking={asking}
        onConfirm={(changes) => tracker.run(() => updateApplicationAction(app.id, changes))}
        onClose={() => setAsking(null)}
      />
    </div>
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

/** Where the application stands, as a pill. */
export function ProgressBadge({ app }: { app: Application }) {
  const progress = applicationProgress(app);
  return (
    <StatusPill tone={PROGRESS_TONE[progress.id]}>
      {progress.id === "waiting" || progress.id === "applied" ? (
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

/** The status choices, under Close… or Edit outcome…, on wide screens. */
function StatusMenu({ app, onPick }: { app: Application; onPick: (change: StatusChange) => void }) {
  // The menu opens inside the page's main landmark, not at the end of <body>.
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <div ref={setContainer} className="relative hidden sm:block">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button ref={triggerRef} variant="secondary">
            {app.status === "closed" ? "Edit outcome…" : "Close…"}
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
 * Hands a pick on, with focus first on the menu's button: a pick that opens the Close dialog
 * returns focus there when it closes, not to the menu item, which goes.
 */
function pickFrom(triggerRef: RefObject<HTMLButtonElement | null>, change: StatusChange, onPick: (change: StatusChange) => void) {
  triggerRef.current?.focus();
  onPick(change);
}

/** In ⋯ on a phone, the status choices, which Close… or Edit outcome… holds on wider screens. */
function PhoneStatusItems({ app, onPick }: { app: Application; onPick: (change: StatusChange) => void }) {
  // Only read while the menu is open, so the server's guess never shows.
  const wide = useMediaQuery("(min-width: 640px)");
  if (wide) return null;
  return (
    <>
      <StatusMenuItems app={app} Item={DialogItem} onPick={onPick} />
      <DropdownMenuSeparator />
    </>
  );
}

/** A status choice in ⋯: closing may open the Close dialog. */
function DialogItem(props: { onSelect: () => void; children: ReactNode }) {
  return <MoreMenuItem opensDialog {...props} />;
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
