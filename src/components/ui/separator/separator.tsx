"use client";

import { Separator as SeparatorPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";

/**
 * A 1px rule in the line colour, between groups of content (shadcn's Separator). With `label`, the
 * rule is split by a word, such as the "or" between two ways to fill in a form: the word is read,
 * the rule is not.
 */
function Separator({
  className,
  orientation = "horizontal",
  decorative = true,
  label,
  ...props
}: ComponentProps<typeof SeparatorPrimitive.Root> & { label?: ReactNode }) {
  const rule =
    "shrink-0 bg-line data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-px";
  if (label === undefined) {
    return (
      <SeparatorPrimitive.Root
        data-slot="separator"
        decorative={decorative}
        orientation={orientation}
        className={cn(rule, className)}
        {...props}
      />
    );
  }
  return (
    <div data-slot="separator" className={cn("flex items-center gap-3", className)}>
      <SeparatorPrimitive.Root decorative orientation="horizontal" className={cn(rule, "flex-1")} {...props} />
      <span className="type-meta text-body">{label}</span>
      <SeparatorPrimitive.Root decorative orientation="horizontal" className={cn(rule, "flex-1")} />
    </div>
  );
}

export { Separator };
