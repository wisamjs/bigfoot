"use client";

import { CircleCheck } from "lucide-react";
import { useEffect, useRef, type ReactElement } from "react";
import { toast, Toaster as Sonner } from "sonner";

/** How long a toast stays: long enough to reach its action, and it pauses while hovered or focused (WCAG 2.2.1). */
export const TOAST_DURATION_MS = 8000;

/**
 * Where toasts appear, once per page tree (the root layout): shadcn/ui's Sonner, bottom right on wide
 * screens; on a phone full width with a 16 px gutter, above the header's floating + (56 px, 16 px
 * in). Sonner announces each politely and pauses its timer while hovered (`showToast` holds it while focused). The look is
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
 * success check, the title in `heading` with its description under it, and an action, such as Open,
 * on the right. `onFocusWithin` hears when focus moves into it and when it leaves.
 */
export function Toast({
  title,
  description,
  action,
  onFocusWithin,
}: {
  title: string;
  description?: string;
  action?: ReactElement;
  onFocusWithin?: (inside: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !onFocusWithin) return;
    const enter = () => onFocusWithin(true);
    const leave = (e: FocusEvent) => {
      if (!el.contains(e.relatedTarget as Node | null)) onFocusWithin(false);
    };
    el.addEventListener("focusin", enter);
    el.addEventListener("focusout", leave);
    return () => {
      el.removeEventListener("focusin", enter);
      el.removeEventListener("focusout", leave);
    };
  }, [onFocusWithin]);
  return (
    <div ref={ref} className="flex w-full items-center gap-3 rounded-card border border-line bg-surface-white p-4 text-body shadow-lg">
      <CircleCheck className="size-5 shrink-0 text-fg-success-strong" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="m-0 font-medium break-words text-heading">{title}</p>
        {description && <p className="m-0 mt-0.5 text-sm break-words">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/**
 * Shows a success toast, such as "Added Northwind Labs" with Open, in the page's `Toaster`. Sonner
 * pauses its timer only under the pointer, so the toast holds while focus is inside it too, for a
 * keyboard to reach its action, and gets its full time again once focus leaves.
 */
export function showToast(props: { title: string; description?: string; action?: ReactElement }) {
  const draw = (id: string | number) => (
    <Toast {...props} onFocusWithin={(inside) => toast.custom(draw, { id, duration: inside ? Infinity : TOAST_DURATION_MS })} />
  );
  toast.custom(draw);
}
