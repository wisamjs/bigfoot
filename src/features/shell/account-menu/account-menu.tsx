"use client";

import { LogOut, Moon, Sun, UserRound } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { signOutAction } from "@/app/actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui";
import { Avatar } from "@/components/shared";
import type { CurrentPage } from "@/features/shell/nav/nav";
import { PhoneMenu } from "@/features/shell/phone-menu/phone-menu";
import { PrefetchRoutes } from "@/features/shell/prefetch-routes/prefetch-routes";
import { switchMode, useDarkMode } from "@/features/shell/theme-toggle/theme-toggle";
import type { CurrentUser } from "@/lib/dal";

// The Account page's link is inside a closed menu at every width, so no <Link> prefetches it until
// the menu opens. Prefetched with every signed-in page instead, Account shows at once from its kept
// reads (BIG-205).
const ACCOUNT_HREFS = ["/account"];

/**
 * The header's menu. On wide screens, the avatar, which opens a menu (dropdown.md, "With header"):
 * who is signed in, Account, Dark mode (BIG-272), and Sign out (BIG-173). Dark mode is a
 * `menuitemcheckbox` with the header toggle's moon, or its sun while dark; choosing it keeps the menu
 * open, so the change is seen in place. It opens inside the header, so its items are in the banner
 * landmark. On a phone, the three lines of PhoneMenu (BIG-262), which take over the
 * screen with the pages too, `current` marked.
 *
 * The server doesn't know the width, so CSS shows one trigger or the other from the first paint; the
 * hidden one is `display: none`, out of the tab order and the accessibility tree.
 */
export function AccountMenu({ user, current }: { user: CurrentUser; current?: CurrentPage }) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [signingOut, startSignOut] = useTransition();
  const dark = useDarkMode();

  return (
    <>
      <PrefetchRoutes hrefs={ACCOUNT_HREFS} />
      <div ref={setContainer} className="relative shrink-0 max-sm:hidden">
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger className="grid size-11 cursor-pointer place-items-center rounded-full transition-shadow hover:ring-2 hover:ring-line-brand-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=open]:ring-2 data-[state=open]:ring-line-brand">
            {/* The name comes from this text alone: the initials are hidden, so they don't read as "A M". */}
            <span className="sr-only">Account menu, {user.name}</span>
            <Avatar user={user} size="md" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" container={container} className="w-64 max-w-[calc(100vw-2rem)]">
            <DropdownMenuLabel className="px-2 py-2">
              <span className="block text-sm font-semibold break-words text-heading">{user.name}</span>
              <span className="block text-sm font-normal break-words text-body">{user.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/account">
                <UserRound aria-hidden />
                Account
              </Link>
            </DropdownMenuItem>
            {/* Not DropdownMenuCheckboxItem: its tick would sit where the icons do, and the icon says the mode. */}
            <DropdownMenuItem
              role="menuitemcheckbox"
              aria-checked={dark}
              onSelect={(event) => {
                event.preventDefault();
                switchMode();
              }}
            >
              <Moon className="dark:hidden" aria-hidden />
              <Sun className="hidden dark:block" aria-hidden />
              Dark mode
            </DropdownMenuItem>
            <DropdownMenuItem disabled={signingOut} onSelect={() => startSignOut(() => signOutAction())}>
              <LogOut aria-hidden />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <PhoneMenu user={user} current={current} />
    </>
  );
}
