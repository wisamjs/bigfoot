"use client";

import { Ellipsis } from "lucide-react";
import { createContext, use, useRef, useState, type ComponentProps, type ReactNode, type Ref, type RefObject } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu/dropdown-menu";

/** The open menu's ⋯, for an item to put focus on. */
const TriggerContext = createContext<RefObject<HTMLButtonElement | null>>({ current: null });

/**
 * ⋯: a secondary button, named by `label` ("More actions, Acme"), that opens a menu of
 * MoreMenuItems. The menu opens inside the wrapper, so inside whatever landmark holds ⋯, not at the
 * end of <body>. `className` goes on the wrapper (`sm:hidden` for a phone-only menu); `ref` reaches
 * ⋯ itself, for a caller that puts focus back on it after something other than a menu item.
 */
export function MoreMenu({
  label,
  className,
  ref,
  children,
}: {
  label: string;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
  children: ReactNode;
}) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  return (
    <div ref={setContainer} className={cn("relative", className)}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button ref={mergeRefs(triggerRef, ref)} variant="secondary" className="px-3" aria-label={label}>
            <Ellipsis className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" container={container}>
          <TriggerContext value={triggerRef}>{children}</TriggerContext>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/**
 * An item in ⋯. One that `opensDialog` puts focus on ⋯ before `onSelect` runs: a dialog returns
 * focus to what had it when it opened, and the item goes with the menu.
 */
export function MoreMenuItem({
  opensDialog = false,
  onSelect,
  ...props
}: Omit<ComponentProps<typeof DropdownMenuItem>, "onSelect"> & {
  opensDialog?: boolean;
  onSelect?: () => void;
}) {
  const triggerRef = use(TriggerContext);
  return (
    <DropdownMenuItem
      {...props}
      onSelect={() => {
        if (opensDialog) triggerRef.current?.focus();
        onSelect?.();
      }}
    />
  );
}

/** Sets each ref to the node: ⋯'s own, and the caller's. */
function mergeRefs<T>(...refs: (Ref<T> | undefined)[]) {
  return (node: T | null) => {
    for (const ref of refs) {
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    }
  };
}
