"use client";

import type { ReactNode } from "react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer/drawer";
import { Modal } from "@/components/ui/modal/modal";
import { useMediaQuery } from "@/hooks/use-media-query";

/**
 * A dialog that suits the screen: `Modal` on wide screens, with its title and Close button; on a
 * phone a sheet that slides up from the bottom (`Drawer`), with its grab handle and a centred
 * title, closed by a swipe down, a tap on the backdrop, or Escape. For a short form, such as Add
 * application, where a box in the middle of a phone wastes the thumb's reach. Only one of the two
 * is ever rendered, picked by width; before hydration that's the sheet, since phones come first.
 */
export function SheetModal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const wide = useMediaQuery("(min-width: 640px)");
  if (wide) {
    return (
      <Modal open={open} onClose={onClose} title={title}>
        <div className="mt-4">{children}</div>
      </Modal>
    );
  }
  return (
    <Drawer open={open} onOpenChange={(next) => !next && onClose()}>
      {/* No description: the title names the sheet and its content explains itself. */}
      <DrawerContent aria-describedby={undefined}>
        <DrawerHeader className="border-b border-line">
          <DrawerTitle>{title}</DrawerTitle>
        </DrawerHeader>
        {/* min-h-0 lets the body shrink and scroll when the keyboard leaves less room than the form needs. */}
        <div className="min-h-0 overflow-y-auto p-4">{children}</div>
      </DrawerContent>
    </Drawer>
  );
}
