import type { ComponentProps } from "react";
import { cn } from "cn";
import { inputVariants } from "@/components/ui/input/input";

/**
 * shadcn/ui's Textarea in Candy's field look (inputs.md): it grows with its text from two lines,
 * up to `max-h-…` from the caller, and can be dragged taller.
 */
function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(inputVariants(), "field-sizing-content min-h-16 resize-y", className)} {...props} />;
}

export { Textarea };
