"use client";

import { Label as LabelPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "cn";

/** shadcn/ui's Label as inputs.md's: block, 14px, medium weight, in the heading colour. Its `htmlFor` is the control's id. */
function Label({ className, ...props }: ComponentProps<typeof LabelPrimitive.Root>) {
  return <LabelPrimitive.Root data-slot="label" className={cn("block text-sm font-medium text-heading", className)} {...props} />;
}

export { Label };
