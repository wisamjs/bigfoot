"use client";

import { House, ListChecks, LogOut, Menu, UserRound } from "lucide-react";
import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { signOutAction } from "@/app/actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar } from "@/features/shell/avatar";
import { NAV_LINKS, type CurrentPage } from "@/features/shell/nav";
import { PrefetchRoutes } from "@/features/shell/prefetch-routes";
import type { CurrentUser } from "@/lib/dal";

// The Account page's one link is inside this menu, so no <Link> prefetches it until the menu opens.
// Prefetched with every signed-in page instead, Account shows at once from its kept reads (BIG-205).
const ACCOUNT_HREFS = ["/account"];

const NAV_ICONS = { "/home": House, "/applications": ListChecks } as const;

/**
 * The header's menu (dropdown.md, "With Header"), opening inside the header so its items are in the
 * banner landmark. On wide screens it is the avatar's menu: who is signed in, Account, and Sign out
 * (BIG-173). On a phone, where the header has no room for the pills or the avatar, it is the
 * three-line menu (BIG-262): who is signed in, Home and Applications with `current` marked, Account,
 * then Sign out after a separator.
 *
 * The server doesn't know the width, so CSS shows one trigger or the other from the first paint; a
 * hidden trigger is `display: none`, out of the tab order and the accessibility tree. Each menu's
 * items render only when it opens, so arrow keys never land on an item that isn't shown.
 */
export function AccountMenu({ user, current }: { user: CurrentUser; current?: CurrentPage }) {
  return (
    <>
      <PrefetchRoutes hrefs={ACCOUNT_HREFS} />
      <HeaderMenu
        user={user}
        className="max-sm:hidden"
        trigger={
          <DropdownMenuTrigger className="grid size-11 cursor-pointer place-items-center rounded-full transition-shadow hover:ring-2 hover:ring-line-brand-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=open]:ring-2 data-[state=open]:ring-line-brand">
            {/* The name comes from this text alone: the initials are hidden, so they don't read as "A M". */}
            <span className="sr-only">Account menu, {user.name}</span>
            <Avatar user={user} size="md" />
          </DropdownMenuTrigger>
        }
      />
      <HeaderMenu
        user={user}
        className="sm:hidden"
        trigger={
          <DropdownMenuTrigger
            aria-label="Menu"
            className="grid size-11 cursor-pointer place-items-center rounded-control text-heading transition-colors hover:bg-card-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=open]:bg-card-strong"
          >
            <Menu className="size-5" aria-hidden />
          </DropdownMenuTrigger>
        }
        pages={NAV_LINKS.map(({ href, label }) => {
          const Icon = NAV_ICONS[href];
          return (
            <DropdownMenuItem key={href} asChild className="min-h-11 aria-[current=page]:bg-card-strong aria-[current=page]:font-semibold aria-[current=page]:text-heading">
              <Link href={href} aria-current={href === current ? "page" : undefined}>
                <Icon aria-hidden />
                {label}
              </Link>
            </DropdownMenuItem>
          );
        })}
      />
    </>
  );
}

/**
 * One of the header's menus: `trigger`, then who is signed in, `pages` (the phone's), Account, and
 * Sign out, after a separator when it lists pages. On a phone every item is a 44 px touch target.
 */
function HeaderMenu({
  user,
  trigger,
  className,
  pages,
}: {
  user: CurrentUser;
  trigger: ReactNode;
  className: string;
  pages?: ReactNode;
}) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [signingOut, startSignOut] = useTransition();

  return (
    <div ref={setContainer} className={`relative shrink-0 ${className}`}>
      <DropdownMenu modal={false}>
        {trigger}
        <DropdownMenuContent align="end" container={container} className="w-64 max-w-[calc(100vw-2rem)]">
          <DropdownMenuLabel className="px-2 py-2">
            <span className="block break-words text-sm font-semibold text-heading">{user.name}</span>
            <span className="block break-words text-sm font-normal text-body">{user.email}</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {pages}
          <DropdownMenuItem asChild className="max-sm:min-h-11">
            <Link href="/account">
              <UserRound aria-hidden />
              Account
            </Link>
          </DropdownMenuItem>
          {pages !== undefined && <DropdownMenuSeparator />}
          <DropdownMenuItem
            className="max-sm:min-h-11"
            disabled={signingOut}
            onSelect={() => startSignOut(() => signOutAction())}
          >
            <LogOut aria-hidden />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
