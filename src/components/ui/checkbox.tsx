"use client";

import { CheckIcon } from "lucide-react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "cn";

/**
 * shadcn/ui's Checkbox as Candy's (radios-checkboxes-toggle.md): 18px with the 8px control radius,
 * a line-medium border on the card colour, brand when checked, and a brand-soft focus ring. Give it
 * a <Label htmlFor> at least 44px tall: the label is the touch target, so the box itself opts out of the 44px floor buttons get on
 * touch screens.
 */
function Checkbox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer inline-flex size-[18px] min-h-0 min-w-0 shrink-0 cursor-pointer items-center justify-center rounded-control border border-line-medium bg-card text-on-brand shadow-xs transition-colors",
        "data-[state=checked]:border-brand data-[state=checked]:bg-brand",
        "focus-visible:ring-2 focus-visible:ring-brand-soft focus-visible:outline-none",
        "disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator data-slot="checkbox-indicator" className="grid place-content-center text-current">
        <CheckIcon className="size-3.5" strokeWidth={3} aria-hidden />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
