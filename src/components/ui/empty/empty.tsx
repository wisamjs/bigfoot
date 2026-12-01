import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "cn";

/**
 * shadcn/ui Empty, restyled with Candy tokens: the frame of an empty state, centred, with media, a
 * title over a description, and content (its actions) below. Bigfoot's own empty states draw it
 * through EmptyState (`@/components/shared`), which puts Bigfoot in the media.
 *
 * `size` sets the spacing and the title's and description's type for every part at once: `card` for
 * an empty list inside a card (type-card-title over type-body), `page` for a page that is only the
 * empty state (type-page-title over type-lead). `ruled` draws a line above it, as under a card's
 * heading or toolbar; `narrow` only below `lg`, where a toolbar sits above it.
 */
const emptyVariants = cva("group/empty flex min-w-0 flex-col items-center text-center", {
  variants: {
    size: {
      card: "gap-4 px-6 pt-8 pb-10",
      page: "gap-6 py-6",
    },
    ruled: {
      false: "",
      true: "border-t border-line",
      narrow: "border-t border-line lg:border-t-0",
    },
  },
  defaultVariants: { size: "card", ruled: false },
});

type EmptyProps = ComponentProps<"div"> & VariantProps<typeof emptyVariants>;

function Empty({ className, size = "card", ruled, ...props }: EmptyProps) {
  return <div data-slot="empty" data-size={size} className={cn(emptyVariants({ size, ruled }), className)} {...props} />;
}

/** The title over its description. */
function EmptyHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="empty-header"
      className={cn("flex max-w-prose flex-col items-center gap-2 group-data-[size=page]/empty:gap-3", className)}
      {...props}
    />
  );
}

/** What the state shows above its words, such as an illustration, at its own size but never wider than the frame. */
function EmptyMedia({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="empty-media" className={cn("flex max-w-full shrink-0 items-center justify-center", className)} {...props} />;
}

/**
 * The state's title. A `div` by default; `asChild` makes its one child the title, such as the
 * heading at the level the page's outline needs.
 */
function EmptyTitle({ className, asChild = false, ...props }: ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div";
  return (
    <Comp
      data-slot="empty-title"
      className={cn("m-0 type-card-title text-heading group-data-[size=page]/empty:type-page-title", className)}
      {...props}
    />
  );
}

/** The line under the title. */
function EmptyDescription({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="empty-description"
      className={cn("m-0 type-body text-body group-data-[size=page]/empty:type-lead", className)}
      {...props}
    />
  );
}

/** What follows the words: the state's action, and anything under it. */
function EmptyContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="empty-content" className={cn("flex w-full max-w-form min-w-0 flex-col items-center gap-6", className)} {...props} />
  );
}

export { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle };
