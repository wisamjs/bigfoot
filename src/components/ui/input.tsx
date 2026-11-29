import { cva } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "cn";

/**
 * inputs.md (8px control radius, not Candy's 24px): full width, contrasting background, brand focus
 * ring; danger border and ring when aria-invalid; faded when disabled. Exported, as buttonVariants is,
 * for a design-system control that can't be an <input>, such as the date picker's button or the notes
 * editor; feature code uses Input, Textarea, or SelectTrigger.
 */
const inputVariants = cva(
  "block w-full min-w-0 rounded-control border border-line-medium bg-surface-white px-3 py-2.5 text-sm text-heading shadow-xs transition-all duration-200 outline-none placeholder:text-body hover:border-line-brand-subtle focus:border-line-brand focus:ring-1 focus:ring-brand disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-line-danger aria-invalid:focus:border-line-danger aria-invalid:focus:ring-line-danger",
);

/** shadcn/ui's Input in Candy's field look. Label it with Label, or put it in a Field. */
function Input({ className, type, ...props }: ComponentProps<"input">) {
  return <input type={type} data-slot="input" className={cn(inputVariants(), className)} {...props} />;
}

export { Input, inputVariants };
