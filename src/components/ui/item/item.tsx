import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Slot } from "radix-ui";

/**
 * shadcn/ui Item, restyled per lists.md and cards.md: one row of a list, with media (a tile or an
 * icon), a title over a description, and actions at its end. A row that holds an ItemLink opens
 * from anywhere on it, and shows the hover its variant gives.
 */

/** A list of Items: a `<ul>`, so each Item is an `<li>` (`asChild`). */
function ItemGroup({ className, ...props }: React.ComponentProps<"ul">) {
  return <ul data-slot="item-group" className={cn("m-0 flex list-none flex-col p-0", className)} {...props} />;
}

const itemVariants = cva("group/item relative flex items-center", {
  variants: {
    variant: {
      /** A row on its own surface: rounded, filled card-strong on hover when it links. */
      default: "gap-3.5 rounded-control px-3 py-2.5 transition-colors duration-200 has-[[data-slot=item-link]]:hover:bg-card-strong",
      /** Rows divided by a rule, as a card's list: no fill, the title takes the hover. */
      divided: "items-start gap-4 border-t border-line py-5 first:border-t-0 first:pt-2",
      /** One short line, such as a day's interviews in a small box: filled card on hover when it links. */
      compact:
        "-mx-1.5 gap-2 rounded-control px-1.5 py-0.5 text-body transition-colors has-[[data-slot=item-link]]:hover:bg-card has-[[data-slot=item-link]]:hover:text-heading pointer-coarse:min-h-11",
    },
  },
  defaultVariants: { variant: "default" },
});

function Item({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof itemVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div";
  return <Comp data-slot="item" data-variant={variant} className={cn(itemVariants({ variant }), className)} {...props} />;
}

/**
 * The link that opens the row: its ::after covers the whole Item, so a tap anywhere on the row
 * follows it, and its focus outline rings the row. Pass the link with `asChild` (a Next.js Link).
 * Anything that must stay selectable or clickable on its own sits above it with `relative z-10`.
 */
function ItemLink({ className, asChild = false, ...props }: React.ComponentProps<"a"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "a";
  return (
    <Comp
      data-slot="item-link"
      className={cn(
        "after:absolute after:inset-0 after:rounded-control group-data-[variant=divided]/item:after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand",
        className,
      )}
      {...props}
    />
  );
}

/** The row's tile or icon, with anything under it (an agenda's time), centred in a column. */
function ItemMedia({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="item-media" className={cn("flex shrink-0 flex-col items-center gap-1", className)} {...props} />;
}

function ItemContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="item-content" className={cn("flex min-w-0 flex-1 flex-col gap-px", className)} {...props} />;
}

/** The row's heaviest text (hierarchy.md, Hierarchy 4). */
function ItemTitle({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="item-title" className={cn("m-0 font-semibold break-words text-heading", className)} {...props} />;
}

function ItemDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="item-description" className={cn("m-0 text-sm break-words text-body", className)} {...props} />;
}

/** The row's end: a time, a mark, a chevron saying it opens another page. */
function ItemActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="item-actions" className={cn("flex shrink-0 items-center gap-2 self-center text-sm text-body", className)} {...props} />
  );
}

export { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemLink, ItemMedia, ItemTitle };
