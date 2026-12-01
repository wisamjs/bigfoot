"use client";

import { Moon, Sun, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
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
import { switchMode, useDarkMode } from "@/features/shell/theme-toggle/theme-toggle";

/** A page the menu links to at every width, with its icon on wide screens: Account. */
export type HeaderMenuLink = { href: string; label: string; Icon: LucideIcon };

/** The menu's last item, a Server Action that leaves the page: Sign out, or the journey's Lock. */
export type HeaderMenuAction = { label: string; Icon: LucideIcon; run: () => Promise<void> };

/** Who the menu is for, written at its top: the job seeker's name and email, or the journey's share info. */
export type HeaderMenuWho = { title: string; detail?: string };

/** No pages or links: one array, so a default prop stays the same between renders. */
export const NONE: readonly never[] = [];

export type HeaderMenuProps = {
  /** The avatar's accessible name: "Account menu, Alex Morgan". */
  label: string;
  /** Whose initials, or photo, the avatar shows. */
  avatar: { name: string | null; image?: string | null };
  who: HeaderMenuWho;
  /** The phone's page rows, first in its menu; wide screens have the header's pills instead. */
  pages?: readonly { href: CurrentPage; label: string }[];
  /** The page marked in `pages`. */
  current?: CurrentPage;
  links?: readonly HeaderMenuLink[];
  action?: HeaderMenuAction;
  /** Where the phone menu's Bigfoot links; without it, Bigfoot is no link. */
  home?: string;
};

/**
 * The header's menu (BIG-173, BIG-329), the same on signed-in pages and the journey. On wide
 * screens, the avatar, which opens a menu (dropdown.md, "With header"): `who`, then `links`, Dark
 * mode (BIG-272), and `action`. Dark mode is a `menuitemcheckbox` with the header toggle's moon, or
 * its sun while dark; choosing it keeps the menu open, so the change is seen in place. It opens inside
 * the header, so its items are in the banner landmark. On a phone, the three lines of PhoneMenu
 * (BIG-262), which take over the screen with `pages` too, `current` marked.
 *
 * The server doesn't know the width, so CSS shows one trigger or the other from the first paint; the
 * hidden one is `display: none`, out of the tab order and the accessibility tree.
 */
export function HeaderMenu({ label, avatar, who, pages, current, links = NONE, action, home }: HeaderMenuProps) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [running, startRun] = useTransition();
  const dark = useDarkMode();

  return (
    <>
      {/* ml-auto: on the journey, with no pills to fill the line, the avatar still sits at its end. */}
      <div ref={setContainer} className="relative ml-auto shrink-0 max-sm:hidden">
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger className="grid size-11 cursor-pointer place-items-center rounded-full transition-shadow hover:ring-2 hover:ring-line-brand-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=open]:ring-2 data-[state=open]:ring-line-brand">
            {/* The name comes from this text alone: the initials are hidden, so they don't read as "A M". */}
            <span className="sr-only">{label}</span>
            <Avatar name={avatar.name} image={avatar.image} size="md" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" container={container} className="w-64 max-w-[calc(100vw-2rem)]">
            <DropdownMenuLabel className="px-2 py-2">
              <span className="block text-sm font-semibold break-words text-heading">{who.title}</span>
              {who.detail && <span className="block text-sm font-normal break-words text-body">{who.detail}</span>}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {links.map(({ href, label: linkLabel, Icon }) => (
              <DropdownMenuItem key={href} asChild>
                <Link href={href}>
                  <Icon aria-hidden />
                  {linkLabel}
                </Link>
              </DropdownMenuItem>
            ))}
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
            {action && (
              <DropdownMenuItem disabled={running} onSelect={() => startRun(action.run)}>
                <action.Icon aria-hidden />
                {action.label}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <PhoneMenu who={who} pages={pages} current={current} links={links} action={action} home={home} />
    </>
  );
}
