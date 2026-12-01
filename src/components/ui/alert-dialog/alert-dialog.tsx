"use client";

import { X } from "lucide-react";
import { AlertDialog as AlertDialogPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button/button";
import { dialogClasses, InertOutside, returnFocusToOpener } from "@/components/ui/dialog/dialog";

/**
 * shadcn/ui AlertDialog on Radix, styled per modals.md as Dialog is (dialog.tsx), so the two look
 * alike. It is the dialog that asks before something that can't be undone: screen readers announce
 * it as an alert dialog, a click on the backdrop doesn't close it, and focus opens on Cancel. Only
 * Cancel, the close button (a Cancel too), Escape, or the action closes it. ConfirmDialog
 * (confirm-dialog.tsx) builds Bigfoot's confirmations from these.
 */
function AlertDialog(props: ComponentProps<typeof AlertDialogPrimitive.Root>) {
  return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />;
}

function AlertDialogTrigger(props: ComponentProps<typeof AlertDialogPrimitive.Trigger>) {
  return <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />;
}

function AlertDialogPortal(props: ComponentProps<typeof AlertDialogPrimitive.Portal>) {
  return <AlertDialogPrimitive.Portal data-slot="alert-dialog-portal" {...props} />;
}

/** modals.md backdrop, as Dialog's. */
function AlertDialogOverlay({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Overlay>) {
  return <AlertDialogPrimitive.Overlay data-slot="alert-dialog-overlay" className={cn(dialogClasses.overlay, className)} {...props} />;
}

/**
 * modals.md container, centred, as Dialog's. The page behind it is inert, and focus goes back to
 * the control that opened it once it closes.
 */
function AlertDialogContent({ className, children, ...props }: ComponentProps<typeof AlertDialogPrimitive.Content>) {
  return (
    <AlertDialogPortal>
      <AlertDialogOverlay />
      <AlertDialogPrimitive.Content
        data-slot="alert-dialog-content"
        onCloseAutoFocus={returnFocusToOpener}
        className={cn(dialogClasses.content, className)}
        {...props}
      >
        <InertOutside />
        {children}
      </AlertDialogPrimitive.Content>
    </AlertDialogPortal>
  );
}

/** modals.md header: the title, with the close button on its right, over a rule. */
function AlertDialogHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="alert-dialog-header" className={cn(dialogClasses.header, className)} {...props} />;
}

/** modals.md footer: the buttons on the right, under a rule. */
function AlertDialogFooter({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="alert-dialog-footer" className={cn("flex justify-end gap-3 border-t border-line pt-4", className)} {...props} />;
}

/** modals.md title: 20px, bold, heading colour. */
function AlertDialogTitle({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return <AlertDialogPrimitive.Title data-slot="alert-dialog-title" className={cn(dialogClasses.title, className)} {...props} />;
}

/** modals.md body text. */
function AlertDialogDescription({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn("m-0 type-body text-body", className)}
      {...props}
    />
  );
}

/**
 * The action: a danger Button, since what an alert dialog asks about can't be undone. It closes the
 * dialog unless its onClick calls preventDefault.
 */
function AlertDialogAction(props: ComponentProps<typeof AlertDialogPrimitive.Action>) {
  return (
    <Button variant="danger" asChild>
      <AlertDialogPrimitive.Action data-slot="alert-dialog-action" {...props} />
    </Button>
  );
}

/** The safe choice, a secondary Button. */
function AlertDialogCancel(props: ComponentProps<typeof AlertDialogPrimitive.Cancel>) {
  return (
    <Button variant="secondary" asChild>
      <AlertDialogPrimitive.Cancel data-slot="alert-dialog-cancel" {...props} />
    </Button>
  );
}

/** modals.md close button, as Dialog's: ghost, 6px padding, an X labelled Close. It cancels. */
function AlertDialogCloseButton({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Cancel>) {
  return (
    <AlertDialogPrimitive.Cancel
      data-slot="alert-dialog-close"
      aria-label="Close"
      className={cn(dialogClasses.close, className)}
      {...props}
    >
      <X className="size-5" aria-hidden />
    </AlertDialogPrimitive.Cancel>
  );
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogCloseButton,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
};
