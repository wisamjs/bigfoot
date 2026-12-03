import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Slot } from "radix-ui";

const alertVariants = cva("flex items-start gap-3 [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0", {
  variants: {
    layout: {
      /** alerts.md: a box of its own on the page. */
      box: "rounded-card border p-4 type-meta",
      /** Nested in a card: the nested surfaces' 8px radius, a little less padding. */
      inset: "rounded-control border px-4 py-3 type-meta",
      /** A strip across the page under the header: a rule below, its content padded by the Container inside. */
      banner: "border-b text-sm",
    },
    variant: {
      brand: "border-line-brand-subtle bg-brand-softer text-fg-brand-strong",
      success: "border-line-success-subtle bg-success-soft text-fg-success-strong",
      danger: "border-line-danger-subtle bg-danger-soft text-fg-danger",
      warning: "border-line-warning-subtle bg-warning-soft text-fg-warning",
      /** A plain aside inside a card: the page's surface colour, body text, an icon in the brand colour. */
      neutral: "border-transparent bg-surface text-body [&>svg]:text-fg-brand",
    },
  },
  defaultVariants: { variant: "brand", layout: "box" },
});

/**
 * shadcn/ui Alert, restyled per alerts.md: 16px padding, 24px radius, a 1px border, and a variant's
 * fill, border, and text; `layout` places it as a box, nested in a card, or as a banner. An icon goes first, then the text. No role by default: pass `role="status"`
 * for news a screen reader should hear, or `asChild` with an `<output>` or `<aside>`.
 */
function Alert({
  className,
  variant,
  layout,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div";
  return <Comp data-slot="alert" className={cn(alertVariants({ variant, layout }), className)} {...props} />;
}

/** alerts.md's heading: 16px, medium weight; `asChild` with an `<h2>` when it heads a section of the page. */
function AlertTitle({ className, asChild = false, ...props }: React.ComponentProps<"p"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "p";
  return <Comp data-slot="alert-title" className={cn("m-0 text-base font-medium", className)} {...props} />;
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-description" className={cn("min-w-0 [&_p]:m-0", className)} {...props} />;
}

export { Alert, AlertDescription, AlertTitle };
