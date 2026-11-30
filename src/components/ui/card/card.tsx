import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "cn";

/**
 * cards.md: the card surface, a 1px rim, the 24px radius, and shadow-xs. It sets no padding or
 * layout, since cards differ in both. `asChild` makes its one child the card, such as a
 * `<section aria-labelledby>` named by its heading, or an `<li>`.
 *
 * `edge` picks the rim: `line` by default, `brand` (--line-brand-subtle) for the cards that
 * carry the brand tint (Home's cards and the next up card, BIG-195), `accent` (--brand) for the one
 * thing on a page that stands out, such as a takeaway, and `danger` for a card about deleting.
 */
const cardVariants = cva("rounded-card border bg-card shadow-xs", {
  variants: {
    edge: {
      line: "border-line",
      brand: "border-line-brand-subtle",
      accent: "border-brand",
      danger: "border-line-danger-subtle",
    },
  },
  defaultVariants: { edge: "line" },
});

type CardProps = ComponentProps<"div"> & VariantProps<typeof cardVariants> & { asChild?: boolean };

function Card({ className, edge, asChild = false, ...props }: CardProps) {
  const Comp = asChild ? Slot.Root : "div";
  return <Comp data-slot="card" className={cn(cardVariants({ edge }), className)} {...props} />;
}

/**
 * A card's heading row: its CardTitle on the left and its CardAction on the right, wrapping under
 * the title when they don't fit. Padded to line up with content that runs edge to edge below it.
 */
function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-5 sm:px-6", className)}
      {...props}
    />
  );
}

/** The card's h2, which names it: give it an `id` for the card's `aria-labelledby`. */
function CardTitle({ className, children, ...props }: ComponentProps<"h2">) {
  return (
    <h2 data-slot="card-title" className={cn("m-0 type-section text-heading", className)} {...props}>
      {children}
    </h2>
  );
}

/** The card's controls, right of its title. */
function CardAction({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-action" className={cn("flex flex-wrap items-center gap-4", className)} {...props} />;
}

export { Card, CardAction, CardHeader, CardTitle };
