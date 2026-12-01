"use client";

import { Lock } from "lucide-react";
import { lockAction } from "@/app/journey/[id]/actions";
import { HeaderBar, HeaderMark, HeaderMenu } from "@/features/shell";

/**
 * The journey's header (BIG-197, BIG-329): the signed-in header's bar and menus, for a viewer. Bigfoot
 * standing, no link, as a viewer has no Home; then the avatar, the job seeker's initials, whose menu
 * says "View only" and who shared it where the app writes the job seeker's name and email, with Dark
 * mode and Lock, which forgets the viewer's cookie and goes back to the passcode page. No Account and
 * no Sign out. On a phone, the same in the three lines' menu, with no page rows. The job seeker's own
 * preview (BIG-198) has no link `id`, so no Lock.
 */
export function JourneyHeader({ id, sharedBy }: { id?: string; sharedBy: string | null }) {
  return (
    <HeaderBar>
      <HeaderMark />
      <HeaderMenu
        label={sharedBy ? `Journey menu, shared by ${sharedBy}` : "Journey menu"}
        avatar={{ name: sharedBy }}
        who={{ title: "View only", detail: sharedBy ? `Shared by ${sharedBy}` : undefined }}
        action={id ? { label: "Lock", Icon: Lock, run: lockAction.bind(null, id) } : undefined}
      />
    </HeaderBar>
  );
}
