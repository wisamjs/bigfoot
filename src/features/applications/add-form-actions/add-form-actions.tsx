import { Button, SaveStatus } from "@/components/ui";
import type { SaveTracker } from "@/hooks/use-save-status";

/**
 * `page`: on a phone the foot sticks to the screen's bottom, keeping the button in reach on a long
 * form (docs/guidelines/mobile.md). `dialog`: its few fields keep the button in reach already.
 */
type AddFormPlace = "page" | "dialog";

const FOOT_CLASSES: Record<AddFormPlace, string> = {
  page: "sticky bottom-0 z-30 mt-2 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-surface py-3 max-md:-mx-6 max-md:px-6 md:static md:bg-transparent md:pt-4 md:pb-0",
  dialog: "mt-2 flex items-center justify-end gap-3 border-t border-line pt-4 max-sm:flex-col-reverse max-sm:items-stretch",
};

/** A second way to add, beside the submit button, such as Save posting. */
type OtherAdd = { text: string; onClick: () => void };

/**
 * The submit button comes first in the DOM, so Enter in a field still submits. There's no saved
 * label: the form goes once it's added.
 */
export function AddFormActions({
  tracker,
  label,
  submitText,
  otherAdd,
  place = "page",
  savingText = "Adding…",
  failureShown = false,
}: {
  tracker: SaveTracker;
  /** What is being added, named in the save status. */
  label: string;
  submitText: string;
  otherAdd?: OtherAdd;
  place?: AddFormPlace;
  /** The save status's text while adding. */
  savingText?: string;
  /** Whether the form shows why adding failed beside a field, so the save status needn't repeat it. */
  failureShown?: boolean;
}) {
  const quiet = tracker.status.phase === "saved" || (failureShown && tracker.status.phase === "failed");
  // Only aria-disabled while saving, so the button pressed keeps focus; the form refuses a second add.
  const saving = tracker.saving || undefined;
  return (
    <div className={FOOT_CLASSES[place]}>
      <SaveStatus
        status={quiet ? { phase: "idle" } : tracker.status}
        label={label}
        savingText={savingText}
        onRetry={tracker.retry}
        className={place === "dialog" ? "max-sm:justify-center" : undefined}
      />
      <div className="flex flex-row-reverse gap-3 max-sm:flex-col">
        <Button type="submit" aria-disabled={saving}>
          {submitText}
        </Button>
        {otherAdd && (
          <Button type="button" variant="secondary" aria-disabled={saving} onClick={otherAdd.onClick}>
            {otherAdd.text}
          </Button>
        )}
      </div>
    </div>
  );
}
