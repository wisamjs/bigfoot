"use client";

import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { cn } from "cn";
import { useInertOutside } from "@/hooks/use-inert-outside";

/**
 * shadcn/ui Dialog on Radix, styled per modals.md. Radix traps focus, closes on Escape and on a
 * backdrop click, and locks the page's scroll. InertOutside makes the page inert, and
 * returnFocusToOpener sends focus back to the control that opened the dialog.
 * Modal (modal.tsx) builds Bigfoot's information dialogs from these; ConfirmDialog builds on
 * AlertDialog instead.
 */
function Dialog(props: ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger(props: ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal(props: ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose(props: ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

const CONTENT = "[data-slot$='-content']";
const OPEN_CONTENT = `${CONTENT}[data-state=open]`;

/**
 * The control that opened the open dialog. A dialog that replaces another opens with focus
 * nowhere, so it keeps the first one's.
 */
let opener: HTMLElement | null = null;

/**
 * Radix returns focus only to a <DialogTrigger>, and Bigfoot's dialogs open from state. Pass as
 * a Content's onCloseAutoFocus: focus goes back to the opener once no dialog is open.
 */
function returnFocusToOpener(event: Event) {
  event.preventDefault();
  if (document.querySelector(OPEN_CONTENT)) return;
  if (opener?.isConnected) opener.focus();
}

/**
 * Renders first inside dialog content while it is open. Notes the opener, and makes everything
 * outside the dialog inert (useInertOutside).
 */
function InertOutside() {
  const ref = useRef<HTMLDivElement>(null);
  // A layout effect, and the content's first child, so it runs before React focuses an autoFocus
  // field further down: focus is still on the control that opened the dialog.
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body && !active.closest(CONTENT)) opener = active;
    // A dialog that goes without closing, as a dialog route does on Back (Add application, BIG-283),
    // never calls onCloseAutoFocus: focus goes back to its opener here instead, once the page it
    // returns to is shown, unless focus has already gone somewhere that can be seen. (A route's
    // dialog stays in the page, hidden, so focus may still be on it.)
    return () => {
      requestAnimationFrame(() => {
        const active = document.activeElement;
        const focusedSomewhere = active instanceof HTMLElement && active !== document.body && active.checkVisibility();
        if (focusedSomewhere || [...document.querySelectorAll(OPEN_CONTENT)].some((el) => el.checkVisibility())) return;
        if (opener?.isConnected) opener.focus();
      });
    };
  }, []);
  useInertOutside(ref);
  return <div ref={ref} hidden />;
}

/**
 * modals.md's look, shared with AlertDialog (alert-dialog.tsx) so Bigfoot's two kinds of dialog
 * look alike: the backdrop, the container, the title row, its title, and its close button.
 */
const dialogClasses = {
  /** Black at 50%, slightly blurred. */
  overlay: "fixed inset-0 z-40 bg-black/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0",
  /** Centred. */
  content:
    "fixed top-1/2 left-1/2 z-50 w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-card border border-line bg-surface-white p-5 text-body shadow-2xl duration-200 outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
  /** The title, with the close button on its right, over a rule. */
  header: "flex items-center justify-between gap-4 border-b border-line pb-4",
  /** 20px, bold, heading colour. */
  title: "m-0 text-xl leading-[1.25] font-bold text-heading",
  /** Ghost, 6px padding. */
  close: "rounded-control p-1.5 text-body transition-colors hover:bg-card hover:text-heading",
};

/** modals.md backdrop. */
function DialogOverlay({ className, ...props }: ComponentProps<typeof DialogPrimitive.Overlay>) {
  return <DialogPrimitive.Overlay data-slot="dialog-overlay" className={cn(dialogClasses.overlay, className)} {...props} />;
}

/** modals.md container, centred. Pass `overlayClassName` to change the backdrop. */
function DialogContent({
  className,
  overlayClassName,
  children,
  showCloseButton = true,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & { overlayClassName?: string; showCloseButton?: boolean }) {
  return (
    <DialogPortal>
      <DialogOverlay className={overlayClassName} />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        onCloseAutoFocus={returnFocusToOpener}
        className={cn(dialogClasses.content, className)}
        {...props}
      >
        <InertOutside />
        {children}
        {showCloseButton && <DialogCloseButton className="absolute top-4 right-4" />}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

/** modals.md close button: ghost, 6px padding, an X labelled Close. */
function DialogCloseButton({ className, ...props }: ComponentProps<typeof DialogPrimitive.Close>) {
  return (
    <DialogPrimitive.Close data-slot="dialog-close" aria-label="Close" className={cn(dialogClasses.close, className)} {...props}>
      <X className="size-5" aria-hidden />
    </DialogPrimitive.Close>
  );
}

/** modals.md title: 20px, bold, heading colour. */
function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title data-slot="dialog-title" className={cn(dialogClasses.title, className)} {...props} />;
}

function DialogDescription({ className, ...props }: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description data-slot="dialog-description" className={cn("m-0 text-sm leading-5 text-body", className)} {...props} />
  );
}

export {
  dialogClasses,
  Dialog,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  InertOutside,
  returnFocusToOpener,
};
