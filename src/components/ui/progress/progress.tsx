"use client";

import { Progress as ProgressPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "cn";

/**
 * A bar that fills toward `max` (100 unless given), in the brand colour on the surface track. A
 * `value` past `max` shows full, as a weekly target beaten is still a full bar.
 */
function Progress({ className, value, max = 100, ...props }: ComponentProps<typeof ProgressPrimitive.Root> & { value: number }) {
  const shown = Math.min(Math.max(value, 0), max);
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={shown}
      max={max}
      className={cn("relative block h-2.5 w-full overflow-hidden rounded-full bg-surface", className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className="block h-full w-full rounded-full bg-brand transition-transform motion-reduce:transition-none"
        style={{ transform: `translateX(-${100 - (shown / max) * 100}%)` }}
      />
    </ProgressPrimitive.Root>
  );
}

export { Progress };
