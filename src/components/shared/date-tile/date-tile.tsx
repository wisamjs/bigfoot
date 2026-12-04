"use client";

import { Skeleton } from "@/components/ui";
import { useIsClient } from "@/hooks/use-is-client";
import { shortMonth, shortWeekday } from "@/lib/format";

const TONES = {
  /** The next interview: filled with the brand colour; Unscheduled, brand-soft with a dashed border. */
  brand: "border-transparent bg-brand text-on-brand",
  /** An interview still ahead. */
  outline: "border-line-medium text-heading",
  /** A completed interview. */
  muted: "border-transparent bg-surface text-heading",
  /** Today's interview in Home's agenda: blue, as the calendar's dots for the days ahead. */
  today: "border-transparent bg-tone-blue text-tone-blue-fg",
};

export type DateTileTone = keyof typeof TONES;

/** What the tile's top line gives. */
const LABELS = { month: shortMonth, weekday: shortWeekday };

/** The tile's shape, shared by every state and the skeleton, so none can drift. */
const SHAPE = "flex size-14 shrink-0 items-center justify-center rounded-control";

/** An Unscheduled interview's tile: "TBD" inside a dashed brand border, filled brand-soft as the next one. */
const TBD_TONES: Record<DateTileTone, string> = {
  brand: "border-2 border-dashed border-line-brand bg-brand-soft text-fg-brand",
  outline: "border-2 border-dashed border-line-brand text-fg-brand",
  muted: "border-2 border-dashed border-line-brand text-fg-brand",
  today: "border-2 border-dashed border-line-brand text-fg-brand",
};

/** A Cancelled interview's tile: muted inside a dashed grey border, as its mark on the strip. */
const CANCELLED_TILE = "border-2 border-dashed border-tone-gray-line text-tone-gray-fg";

/**
 * Which tile: a date (`at`) in a tone, or TBD (`at` null); or a Cancelled interview's, its date
 * muted, or a dash with no date. A Cancelled tile has no tone of its own.
 */
type TileState = { at: string | null; cancelled?: false; tone?: DateTileTone } | { at: string | null; cancelled: true; tone?: never };

/**
 * An interview's date as a small calendar tile, in the viewer's time zone, so skeletons hold its place
 * until hydration. Decorative: the date is always written out beside it, so screen readers skip it.
 */
export function DateTile({
  label = "month",
  className = "",
  ...state
}: TileState & {
  label?: keyof typeof LABELS;
  className?: string;
}) {
  const isClient = useIsClient();
  if (state.cancelled) {
    if (state.at === null) {
      return (
        <span aria-hidden className={`${SHAPE} text-xl leading-none font-bold ${CANCELLED_TILE} ${className}`}>
          –
        </span>
      );
    }
    return (
      <span aria-hidden className={`${SHAPE} flex-col gap-1.5 ${CANCELLED_TILE} ${className}`}>
        <TileLines date={isClient ? new Date(state.at) : null} label={label} />
      </span>
    );
  }
  const tone = state.tone ?? "outline";
  if (state.at === null) {
    return (
      <span aria-hidden className={`${SHAPE} text-base leading-none font-bold tracking-wide ${TBD_TONES[tone]} ${className}`}>
        TBD
      </span>
    );
  }
  return (
    <span aria-hidden className={`${SHAPE} flex-col gap-1.5 border ${TONES[tone]} ${className}`}>
      <TileLines date={isClient ? new Date(state.at) : null} label={label} />
    </span>
  );
}

/** A dated tile's two lines, or their skeletons until hydration (`date` null). */
function TileLines({ date, label }: { date: Date | null; label: keyof typeof LABELS }) {
  if (!date) {
    return (
      <>
        <Skeleton className="inline-block h-3 w-6 align-top opacity-60" />
        <Skeleton className="inline-block h-5 w-5 align-top opacity-60" />
      </>
    );
  }
  return (
    <>
      {/* leading-none on both lines, so the glyphs, not their line boxes, are what gets centred;
          pl matches the tracking after the last letter, so the word centres too. */}
      <span className="pl-[0.06em] type-eyebrow">{LABELS[label](date)}</span>
      <span className="text-xl leading-none font-bold">{date.getDate()}</span>
    </>
  );
}

/** A DateTile's place while a list loads: the tile's shape in skeleton. */
export function DateTileSkeleton() {
  return <Skeleton className={SHAPE} />;
}
