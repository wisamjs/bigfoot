"use client";

import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui";
import { ADDS } from "@/features/shell/nav/nav";

/**
 * The wide screen's + (BIG-272), the one way to add there, as the floating + is a phone's: a brand
 * "+ Add ▾" button just left of the avatar, named "Add", on every signed-in page. Adding is the
 * app's main job, so it is brand, and the view below it doesn't count it (buttons.md, Action
 * Hierarchy). It opens a menu (shadcn DropdownMenu) with Add application, Save posting (BIG-305), and
 * Add interview. The menu opens inside the header, so its items are in the banner landmark. Not shown
 * on a phone. Picking an item puts focus back on the + at once: the menu would only do so once its
 * exit animation ends, and a dialog the item opens, such as Add application, mounting before then
 * would return focus to the item, gone by the time it closes, and so to the page.
 */
export function HeaderAdd() {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <div ref={setContainer} className="relative shrink-0 max-sm:hidden">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button ref={triggerRef} aria-label="Add">
            <Plus className="size-4" aria-hidden />
            Add
            <ChevronDown className="-mr-0.5 size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" container={container} className="w-56">
          {ADDS.map(({ href, label, Icon }) => (
            <DropdownMenuItem key={href} asChild>
              {/* On the link, not the item's onSelect: Link prevents the click's default, which skips onSelect. */}
              <Link href={href} onClick={() => triggerRef.current?.focus()}>
                <Icon aria-hidden />
                {label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
