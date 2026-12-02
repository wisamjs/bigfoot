"use client";

import { ChevronDown, Funnel, X } from "lucide-react";
import { useId, useState } from "react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui";
import { parseProgressFilter, PROGRESS_LABELS, PROGRESS_VALUES, type ProgressFilter } from "@/lib/applications";

// The applications page's progress filter: a toggle group on wide screens, a menu button in
// the card's toolbar below `lg`. Both offer All and each progress value that has applications, with
// its count.

type FilterProps = {
  progress: ProgressFilter;
  counts: Record<ProgressFilter, number>;
  onProgress: (progress: ProgressFilter) => void;
};

/** The All choice's label, or the progress value's name. */
export function progressLabel(progress: ProgressFilter): string {
  return progress === "all" ? "All" : PROGRESS_LABELS[progress];
}

/** All, then each progress value with applications, in order of progress. */
function choices(counts: Record<ProgressFilter, number>): ProgressFilter[] {
  return ["all", ...PROGRESS_VALUES.filter((progress) => counts[progress] > 0)];
}

/** The filter on wide screens (`lg` and up): a labelled toggle group, one item per choice and its count. */
export function ProgressToggleGroup({ progress, counts, onProgress }: FilterProps) {
  const labelId = useId();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span id={labelId} className="text-sm font-medium text-heading">
        Progress
      </span>
      <ToggleGroup
        type="single"
        aria-labelledby={labelId}
        value={progress}
        // Pressing the picked item again would unpick it: the filter always has a value.
        onValueChange={(value) => value && onProgress(parseProgressFilter(value))}
      >
        {choices(counts).map((choice) => (
          <ToggleGroupItem key={choice} value={choice} className="group/item whitespace-nowrap">
            {progressLabel(choice)}{" "}
            <span className="font-normal text-body group-data-[state=on]/item:text-fg-brand-strong">{counts[choice]}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

/** The filter below `lg`: a menu button in the picked look while a value other than All is picked. */
export function ProgressMenu({ progress, counts, onProgress }: FilterProps) {
  // The menu opens inside the page's main landmark, not at the end of <body>.
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const labelId = useId();
  const [all, ...values] = choices(counts);
  const filtered = progress !== "all";
  const item = (choice: ProgressFilter) => (
    <DropdownMenuRadioItem key={choice} value={choice}>
      {progressLabel(choice)}
      <span className="ml-auto pl-4 text-body">{counts[choice]}</span>
    </DropdownMenuRadioItem>
  );
  return (
    <div ref={setContainer} className="relative">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="secondary"
            // Its text is its accessible name, like the sort menu's button beside it.
            className={filtered ? "border-line-brand bg-brand-soft text-fg-brand-strong hover:bg-brand-soft" : undefined}
          >
            <Funnel className="size-4" aria-hidden />
            Filter: {progressLabel(progress)}
            <ChevronDown className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          // Named by its heading rather than by the button, as Radix would.
          aria-labelledby={labelId}
          align="start"
          collisionPadding={16}
          container={container}
          className="max-w-[calc(100vw-2rem)]"
        >
          <DropdownMenuLabel id={labelId}>Filter by progress</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={progress} onValueChange={(value) => onProgress(parseProgressFilter(value))}>
            {item(all)}
            {values.length > 0 && <DropdownMenuSeparator />}
            {values.map(item)}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/**
 * Closed is counted on its own, as All doesn't count it. The live region stays in place while
 * unfiltered, empty, so the first filter is announced too.
 */
export function FilterStatus({ progress, shown, counts, onProgress, className = "" }: FilterProps & { shown: number; className?: string }) {
  const text = progress === "all" ? "" : progress === "closed" ? `Showing ${shown} Closed` : `Showing ${shown} of ${counts.all}`;
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <p aria-live="polite" className="m-0 text-sm text-body">
        {text}
      </p>
      {progress !== "all" && <ClearFilter onClear={() => onProgress("all")} />}
    </div>
  );
}

/** Clear filter: back to All. A tertiary button, or the brand one where it is the view's call to action. */
export function ClearFilter({ onClear, variant = "tertiary" }: { onClear: () => void; variant?: "tertiary" | "brand" }) {
  return (
    <Button variant={variant} onClick={onClear}>
      <X className="size-4" aria-hidden />
      Clear filter
    </Button>
  );
}
