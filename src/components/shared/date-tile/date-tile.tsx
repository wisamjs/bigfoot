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

/** An Unscheduled interview's tile (BIG-221): "TBD" inside a dashed brand border, filled brand-soft as the next one. */
const TBD_TONES: Record<DateTileTone, string> = {
  brand: "border-2 border-dashed border-line-brand bg-brand-soft text-fg-brand",
  outline: "border-2 border-dashed border-line-brand text-fg-brand",
  muted: "border-2 border-dashed border-line-brand text-fg-brand",
  today: "border-2 border-dashed border-line-brand text-fg-brand",
};

/** An Abandoned interview's tile (BIG-222): a dash inside a dashed grey border, as its mark on the strip. */
const ABANDONED_TILE = "border-2 border-dashed border-tone-gray-line text-tone-gray-fg";

/**
 * An interview's month and day as a small calendar tile ("NOV / 25"), or its weekday and day
 * ("WED / 25", `label="weekday"`, where a month heads the list), in the viewer's time zone
 * (skeleton shapes in their place until hydration, BIG-239),
 * "TBD" for an Unscheduled interview (`at` null), or a dash for an Abandoned one (`abandoned`).
 * Decorative: the date, "Date TBD" or "Didn't happen" is always written out beside it, so screen
 * readers skip the tile.
 */
export function DateTile({
  at,
  tone = "outline",
  label = "month",
  abandoned = false,
  className = "",
}: {
  at: string | null;
  tone?: DateTileTone;
  label?: keyof typeof LABELS;
  abandoned?: boolean;
  className?: string;
}) {
  const isClient = useIsClient();
  if (abandoned) {
    return (
      <span aria-hidden className={`${SHAPE} text-xl leading-none font-bold ${ABANDONED_TILE} ${className}`}>
        –
      </span>
    );
  }
  if (at === null) {
    return (
      <span aria-hidden className={`${SHAPE} text-base leading-none font-bold tracking-wide ${TBD_TONES[tone]} ${className}`}>
        TBD
      </span>
    );
  }
  return (
    <span aria-hidden className={`${SHAPE} flex-col gap-1.5 border ${TONES[tone]} ${className}`}>
      <TileLines date={isClient ? new Date(at) : null} label={label} />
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
