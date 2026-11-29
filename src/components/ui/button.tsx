import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "cn";

/**
 * buttons.md: the look comes from Candy's .btn classes in globals.css (radius, rim, glint); the
 * size table and the danger variant are utilities. Disabled buttons fade and say so on hover.
 * `aria-disabled` looks the same but keeps focus: use it on a submit button while its form is
 * pending, so focus stays in place for the error or result that follows.
 *
 * `link` is a CTA link (buttons.md's Action Hierarchy, typography.md): brand text, medium weight,
 * underlined at rest as phones don't hover, darker under the pointer, and 44px to touch. It takes
 * the size of the text around it, so it has no `size`.
 */
const buttonVariants = cva(
  "disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        brand: "btn btn-brand",
        secondary: "btn btn-secondary",
        tertiary: "btn btn-tertiary",
        /** For actions that delete something for good. */
        danger: "btn border-line-danger bg-danger-soft text-fg-danger hover:bg-line-danger-subtle",
        link: "touch-target inline-flex items-center gap-1.5 rounded-control font-medium text-fg-brand underline underline-offset-4 transition-colors hover:text-fg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
      },
      size: {
        sm: "px-3 py-2 text-sm",
        md: "px-4 py-2.5 text-sm",
        lg: "px-5 py-3 text-base",
        xl: "px-6 py-3.5 text-base",
      },
    },
    defaultVariants: { variant: "brand", size: "md" },
  },
);

type ButtonVariant = Exclude<VariantProps<typeof buttonVariants>["variant"], null | undefined>;
type ButtonSize = Exclude<VariantProps<typeof buttonVariants>["size"], null | undefined>;

/** A bordered button takes a size; a link takes its text's size, so it can't be given one. */
type Look = { variant?: Exclude<ButtonVariant, "link">; size?: ButtonSize } | { variant: "link"; size?: never };

type ButtonProps = Omit<ComponentProps<"button">, "size"> & Look & { asChild?: boolean };

/** A Candy button. `asChild` styles its one child instead, such as a Next.js <Link>. */
function Button({ className, variant, size, asChild = false, type = "button", ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      // null, not undefined, so a link gets no size from the default.
      className={cn(buttonVariants({ variant, size: variant === "link" ? null : size }), className)}
      // A <button> defaults to type="button" here, so it never submits a form by accident.
      type={asChild ? undefined : type}
      {...props}
    />
  );
}

export { Button, buttonVariants };
