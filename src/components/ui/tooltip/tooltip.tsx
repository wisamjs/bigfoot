"use client";

import * as React from "react";
import { cn } from "cn";
import { Tooltip as TooltipPrimitive } from "radix-ui";

/**
 * shadcn/ui Tooltip on Radix, styled per tooltips-popovers.md's light tooltip: the card colour, a
 * 1px line, heading text, 8px radius, shadow-xs. It opens on hover and focus, as Radix's does, and
 * on a tap too (phones have no hover, docs/guidelines/mobile.md): a tap on the trigger toggles it.
 * Each Tooltip brings its own provider, so nothing has to wrap the app.
 */

const TapContext = React.createContext<{ open: boolean; setOpen: (open: boolean) => void } | null>(null);

function Tooltip({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  const [openState, setOpenState] = React.useState(defaultOpen);
  const open = openProp ?? openState;
  const setOpen = React.useCallback(
    (next: boolean) => {
      setOpenState(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );
  const tap = React.useMemo(() => ({ open, setOpen }), [open, setOpen]);
  return (
    <TooltipPrimitive.Provider delayDuration={delayDuration}>
      <TapContext value={tap}>
        <TooltipPrimitive.Root data-slot="tooltip" open={open} onOpenChange={setOpen} {...props} />
      </TapContext>
    </TooltipPrimitive.Provider>
  );
}

/**
 * What the tooltip explains: a button by default, so it takes focus. A click or tap toggles the
 * tooltip, where Radix's would only close it.
 */
function TooltipTrigger({ onClick, onPointerDown, ...props }: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  const tap = React.use(TapContext);
  // Whether it was open when the pointer went down: Radix closes it then, before the click.
  const openAtPressRef = React.useRef<boolean | null>(null);
  return (
    <TooltipPrimitive.Trigger
      data-slot="tooltip-trigger"
      type="button"
      onPointerDown={(event) => {
        openAtPressRef.current = tap?.open ?? null;
        onPointerDown?.(event);
      }}
      onClick={(event) => {
        onClick?.(event);
        const wasOpen = openAtPressRef.current ?? tap?.open ?? false;
        openAtPressRef.current = null;
        if (event.defaultPrevented) return;
        // Stops Radix's own click, which only closes it.
        event.preventDefault();
        tap?.setOpen(!wasOpen);
      }}
      {...props}
    />
  );
}

function TooltipContent({ className, sideOffset = 4, children, ...props }: React.ComponentProps<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        className={cn(
          "z-50 w-fit max-w-xs origin-(--radix-tooltip-content-transform-origin) animate-in rounded-control border border-line bg-card px-3 py-2 text-sm font-medium whitespace-pre-line text-heading shadow-xs fade-in-0 zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
          className,
        )}
        {...props}
      >
        {children}
        {/* tooltips-popovers.md: the arrow matches the tooltip's fill; Radix draws it as an SVG. */}
        <TooltipPrimitive.Arrow className="fill-card" />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}

export { Tooltip, TooltipContent, TooltipTrigger };
