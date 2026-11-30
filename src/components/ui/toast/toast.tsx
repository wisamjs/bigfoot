"use client";

import { CircleCheck } from "lucide-react";
import type { ReactElement } from "react";
import { toast, Toaster as Sonner } from "sonner";

/** How long a toast stays: long enough to reach its action, and it pauses while hovered or focused (WCAG 2.2.1). */
export const TOAST_DURATION_MS = 8000;

/**
 * Where toasts appear, once per page tree (the root layout): shadcn/ui's Sonner, bottom right on wide
 * screens; on a phone full width with a 16 px gutter, above the header's floating + (56 px, 16 px
 * in). Sonner announces each politely and pauses its timer while hovered or focused. The look is
 * `Toast`'s, drawn by each toast itself, so none of Sonner's own styling shows.
 */
export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      offset={24}
      mobileOffset={{ bottom: 88, left: 16, right: 16 }}
      duration={TOAST_DURATION_MS}
      toastOptions={{ unstyled: true }}
    />
  );
}

/**
 * A toast's look (Candy): `surface-white` with a `line` border, the card radius and `shadow-lg`, a
 * success check, the title in `heading` with its description under it, and an action, such as Open, on the right.
 */
export function Toast({ title, description, action }: { title: string; description?: string; action?: ReactElement }) {
  return (
    <div className="flex w-full items-center gap-3 rounded-card border border-line bg-surface-white p-4 text-body shadow-lg">
      <CircleCheck className="size-5 shrink-0 text-fg-success-strong" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="m-0 font-medium break-words text-heading">{title}</p>
        {description && <p className="m-0 mt-0.5 text-sm break-words">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Shows a success toast, such as "Added Northwind Labs" with Open, in the page's `Toaster`. */
export function showToast(props: { title: string; description?: string; action?: ReactElement }) {
  toast.custom(() => <Toast {...props} />);
}
