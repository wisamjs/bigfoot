"use client";

import { Lock } from "lucide-react";
import { HeaderBar, HeaderMark, HeaderMenu, useAppActions } from "@/features/shell";

/**
 * The journey's header: the signed-in header's bar and menus, for a viewer, who has no Home,
 * Account, or Sign out. The job seeker's own preview has no link `id`, so no Lock.
 */
export function JourneyHeader({ id, sharedBy }: { id?: string; sharedBy: string | null }) {
  const { lockAction } = useAppActions();
  return (
    <HeaderBar>
      <HeaderMark />
      <HeaderMenu
        label={sharedBy ? `Journey menu, shared by ${sharedBy}` : "Journey menu"}
        avatar={{ name: sharedBy }}
        who={{ title: "View only", detail: sharedBy ? `Shared by ${sharedBy}` : undefined }}
        actions={id ? [{ label: "Lock", Icon: Lock, run: lockAction.bind(null, id) }] : undefined}
      />
    </HeaderBar>
  );
}
