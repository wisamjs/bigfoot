"use client";

/**
 * shadcn/ui Drawer on vaul, restyled with Candy tokens (modals.md: the surface, line, and card radius;
 * the Dialog's blurred backdrop). A bottom drawer slides up and closes with a swipe down, Escape, or a
 * tap on the backdrop; vaul traps focus and locks the page's scroll. With the phone's keyboard open,
 * it sits on the keyboard and its body scrolls (BIG-297).
 */

import * as React from "react";
import { cn } from "cn";
import { Drawer as DrawerPrimitive } from "vaul";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";

/** Room kept above the drawer with the keyboard open, so its top edge reads as a sheet's. */
const KEYBOARD_TOP_GAP = 16;

/**
 * Focus moves inside when it opens, as a Dialog's does; vaul leaves it on the trigger by default.
 * vaul's own keyboard handling (`repositionInputs`) is off: it raised the drawer by the keyboard's
 * height while iOS Safari also panned the page, so the two stacked, pushing the title off the top
 * and leaving a gap above the keyboard (BIG-297). DrawerContent places it on the keyboard instead.
 */
function Drawer({ autoFocus = true, ...props }: React.ComponentProps<typeof DrawerPrimitive.Root>) {
  return (
    <DrawerPrimitive.Root
      data-slot="drawer"
      // eslint-disable-next-line jsx-a11y/no-autofocus -- vaul's prop, not the HTML attribute: it moves focus into the open drawer, as a dialog must.
      autoFocus={autoFocus}
      repositionInputs={false}
      {...props}
    />
  );
}

function DrawerTrigger({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Trigger>) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />;
}

function DrawerPortal({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Portal>) {
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />;
}

function DrawerClose({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Close>) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />;
}

function DrawerOverlay({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Overlay>) {
  return (
    <DrawerPrimitive.Overlay
      data-slot="drawer-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/50 backdrop-blur-sm data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
        className,
      )}
      {...props}
    />
  );
}

/**
 * The drawer's panel. With the keyboard open it sits on the keyboard's top edge, no taller than the
 * room above it, and brings the field being typed in back into view once it has shrunk.
 */
function DrawerContent({ className, children, style, ...props }: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  const keyboard = useKeyboardInset();
  React.useEffect(() => {
    const focused = document.activeElement;
    if (keyboard && focused instanceof HTMLElement && focused.closest("[data-slot=drawer-content]")) {
      focused.scrollIntoView({ block: "nearest" });
    }
  }, [keyboard]);
  return (
    <DrawerPortal data-slot="drawer-portal">
      <DrawerOverlay />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        style={keyboard ? { ...style, bottom: keyboard.bottom, maxHeight: keyboard.height - KEYBOARD_TOP_GAP } : style}
        className={cn(
          "group/drawer-content fixed z-50 flex h-auto flex-col border-line bg-surface-white text-body outline-none",
          "data-[vaul-drawer-direction=top]:inset-x-0 data-[vaul-drawer-direction=top]:top-0 data-[vaul-drawer-direction=top]:mb-24 data-[vaul-drawer-direction=top]:max-h-[80vh] data-[vaul-drawer-direction=top]:rounded-b-card data-[vaul-drawer-direction=top]:border-b",
          "data-[vaul-drawer-direction=bottom]:inset-x-0 data-[vaul-drawer-direction=bottom]:bottom-0 data-[vaul-drawer-direction=bottom]:mt-24 data-[vaul-drawer-direction=bottom]:max-h-[80vh] data-[vaul-drawer-direction=bottom]:rounded-t-card data-[vaul-drawer-direction=bottom]:border-t",
          "data-[vaul-drawer-direction=right]:inset-y-0 data-[vaul-drawer-direction=right]:right-0 data-[vaul-drawer-direction=right]:w-3/4 data-[vaul-drawer-direction=right]:border-l data-[vaul-drawer-direction=right]:sm:max-w-sm",
          "data-[vaul-drawer-direction=left]:inset-y-0 data-[vaul-drawer-direction=left]:left-0 data-[vaul-drawer-direction=left]:w-3/4 data-[vaul-drawer-direction=left]:border-r data-[vaul-drawer-direction=left]:sm:max-w-sm",
          className,
        )}
        {...props}
      >
        <div className="mx-auto mt-4 hidden h-2 w-[100px] shrink-0 rounded-full bg-line-medium group-data-[vaul-drawer-direction=bottom]/drawer-content:block" />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  );
}

function DrawerHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        "flex flex-col gap-0.5 p-4 group-data-[vaul-drawer-direction=bottom]/drawer-content:text-center group-data-[vaul-drawer-direction=top]/drawer-content:text-center md:gap-1.5 md:text-left",
        className,
      )}
      {...props}
    />
  );
}

function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="drawer-footer" className={cn("mt-auto flex flex-col gap-2 p-4", className)} {...props} />;
}

function DrawerTitle({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  return <DrawerPrimitive.Title data-slot="drawer-title" className={cn("type-section text-heading", className)} {...props} />;
}

function DrawerDescription({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  return <DrawerPrimitive.Description data-slot="drawer-description" className={cn("text-sm text-body", className)} {...props} />;
}

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
};
