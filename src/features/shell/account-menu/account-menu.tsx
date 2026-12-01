"use client";

import { LogOut, UserRound } from "lucide-react";
import { signOutAction } from "@/app/actions";
import { HeaderMenu, type HeaderMenuAction, type HeaderMenuLink } from "@/features/shell/header-menu/header-menu";
import { NAV_LINKS, type CurrentPage } from "@/features/shell/nav/nav";
import { PrefetchRoutes } from "@/features/shell/prefetch-routes/prefetch-routes";
import type { CurrentUser } from "@/lib/dal";

// The Account page's link is inside a closed menu at every width, so no <Link> prefetches it until
// the menu opens. Prefetched with every signed-in page instead, Account shows at once from its kept
// reads (BIG-205).
const ACCOUNT_HREFS = ["/account"];

const LINKS: readonly HeaderMenuLink[] = [{ href: "/account", label: "Account", Icon: UserRound }];
const SIGN_OUT: HeaderMenuAction = { label: "Sign out", Icon: LogOut, run: signOutAction };

/**
 * The signed-in header's menu (BIG-173): HeaderMenu for the job seeker, with their name and email,
 * Account, and Sign out, and on a phone the top-level pages too (BIG-262), `current` marked.
 */
export function AccountMenu({ user, current }: { user: CurrentUser; current?: CurrentPage }) {
  return (
    <>
      <PrefetchRoutes hrefs={ACCOUNT_HREFS} />
      <HeaderMenu
        label={`Account menu, ${user.name}`}
        avatar={{ name: user.name || user.firstName, image: user.image }}
        who={{ title: user.name, detail: user.email }}
        pages={NAV_LINKS}
        current={current}
        links={LINKS}
        action={SIGN_OUT}
        home="/home"
      />
    </>
  );
}
