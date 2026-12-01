"use client";

import type { ReactNode } from "react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer/drawer";
import { Modal } from "@/components/ui/modal/modal";
import { useMediaQuery } from "@/hooks/use-media-query";

/**
 * Modal on wide screens, a Drawer on a phone, where a box in the middle wastes the thumb's reach. Only
 * one is rendered, picked by width; before hydration that's the Drawer, since phones come first.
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
