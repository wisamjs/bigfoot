"use client";

import { LogOut, UserRound } from "lucide-react";
import { signOutAction } from "@/app/actions";
import { Avatar } from "@/components/shared";
import { MenuDropdown, type HeaderMenuAction, type HeaderMenuLink, type MenuItems } from "@/features/shell/header-menu/header-menu";
import { NAV_SECTIONS, type CurrentPage } from "@/features/shell/nav/nav";
import { PhoneMenu } from "@/features/shell/phone-menu/phone-menu";
import type { CurrentUser } from "@/lib/dal";

const LINKS: readonly HeaderMenuLink[] = [{ href: "/account", label: "Account", Icon: UserRound }];
const SIGN_OUT: HeaderMenuAction = { label: "Sign out", Icon: LogOut, run: signOutAction };

/** What the job seeker's menu holds, in the sidebar and the header alike: their name and email, Account, and Sign out. */
function accountItems(user: CurrentUser): MenuItems {
  return { who: { title: user.name, detail: user.email }, links: LINKS, action: SIGN_OUT };
}

/** The sidebar's foot: the job seeker's avatar and name over the menu's name, opening their menu above it. */
export function AccountMenu({ user }: { user: CurrentUser }) {
  return (
    <MenuDropdown
      {...accountItems(user)}
      side="top"
      triggerClassName="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-control p-1 text-left transition-colors hover:bg-card-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=open]:bg-card-strong"
      trigger={
        <>
          <Avatar name={user.name || user.firstName} image={user.image} size="md" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-heading">{user.name}</span>
            {/* The button's name is its text, so the hidden word ends it as a menu's. */}
            <span className="block type-meta text-body">
              Account<span className="sr-only"> menu</span>
            </span>
          </span>
        </>
      }
    />
  );
}

/** The header's menu under 1024 px: the job seeker's, with the top-level pages under their groups, `current` marked. */
export function HeaderAccountMenu({ user, current }: { user: CurrentUser; current?: CurrentPage }) {
  return <PhoneMenu {...accountItems(user)} sections={NAV_SECTIONS} current={current} home="/home" until="lg" />;
}
