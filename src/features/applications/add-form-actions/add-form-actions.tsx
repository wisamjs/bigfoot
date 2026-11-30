import { Button, SaveStatus } from "@/components/ui";
import type { SaveTracker } from "@/hooks/use-save-status";

/**
 * Where the form sits, which sets its foot's layout:
 * - `page`: an Add page (Add interview). On a phone the foot sticks to the bottom of the screen, so
 *   the button is in reach however long the form is (docs/guidelines/mobile.md).
 * - `dialog`: Add application's dialog, or its sheet on a phone (BIG-283), whose few fields keep the
 *   button in reach. On a phone the button spans the sheet, with the save status above it.
 */
type AddFormPlace = "page" | "dialog";

const FOOT_CLASSES: Record<AddFormPlace, string> = {
  page: "sticky bottom-0 z-30 mt-2 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-surface py-3 max-md:-mx-6 max-md:px-6 md:static md:bg-transparent md:pt-4 md:pb-0",
  dialog: "mt-2 flex items-center justify-end gap-3 border-t border-line pt-4 max-sm:flex-col-reverse max-sm:items-stretch",
};

/**
 * The foot of an Add form: its save status and its submit button. There's no Cancel: the page's
 * back link, or the dialog's Close, leaves it. And no "Saved": the form goes once it's added.
 */
export function AddFormActions({
  tracker,
  label,
  submitText,
  place = "page",
  savingText = "Adding…",
  failureShown = false,
}: {
  tracker: SaveTracker;
  /** What is being added, for the save status, such as "New interview". */
  label: string;
  submitText: string;
  place?: AddFormPlace;
  /** What the save status says while adding, such as "Reading the job posting…" (BIG-284). */
  savingText?: string;
  /** Whether the form shows why adding failed beside a field, so the save status needn't repeat it. */
  failureShown?: boolean;
}) {
  const quiet = tracker.status.phase === "saved" || (failureShown && tracker.status.phase === "failed");
  return (
    <div className={FOOT_CLASSES[place]}>
      <SaveStatus
        status={quiet ? { phase: "idle" } : tracker.status}
        label={label}
        savingText={savingText}
        onRetry={tracker.retry}
        className={place === "dialog" ? "max-sm:justify-center" : undefined}
      />
      <Button type="submit" aria-disabled={tracker.saving || undefined}>
        {submitText}
      </Button>
    </div>
  );
}
