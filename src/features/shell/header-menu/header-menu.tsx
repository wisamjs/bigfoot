"use client";

import { Moon, Sun, type LucideIcon } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui";
import { Avatar, Link } from "@/components/shared";
import { PhoneMenu } from "@/features/shell/phone-menu/phone-menu";
import { switchMode, useDarkMode } from "@/features/shell/theme-toggle/theme-toggle";

/** A page the menu links to at every width, with its icon on wide screens: Account. */
export type HeaderMenuLink = { href: string; label: string; Icon: LucideIcon };

/**
 * One of the menu's last items: an action that leaves the page, such as Sign out or the journey's
 * Lock, or the Demo's Reset Demo, which `opensDialog` of its own, so the phone's menu closes first.
 */
export type HeaderMenuAction = { label: string; Icon: LucideIcon; run: () => Promise<void> | void; opensDialog?: boolean };

/** Who the menu is for, written at its top: the job seeker's name and email, or the journey's share info. */
export type HeaderMenuWho = { title: string; detail?: string };

/** No pages or links: one array, so a default prop stays the same between renders. */
export const NONE: readonly never[] = [];

/** What the menu holds at every width: who it is for, its links, Dark mode, and its actions. */
export type MenuItems = { who: HeaderMenuWho; links?: readonly HeaderMenuLink[]; actions?: readonly HeaderMenuAction[] };

/**
 * The wide screen's menu, opened by a button holding `trigger`: who it is for, `links`, Dark mode,
 * and `actions`. `side="top"` opens it above, for the sidebar's foot.
 */
export function MenuDropdown({
  trigger,
  triggerClassName,
  who,
  links = NONE,
  actions = NONE,
  side = "bottom",
  className,
}: MenuItems & { trigger: ReactNode; triggerClassName: string; side?: "top" | "bottom"; className?: string }) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [running, startRun] = useTransition();
  const dark = useDarkMode();

  return (
    <div ref={setContainer} className={className}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger className={triggerClassName}>{trigger}</DropdownMenuTrigger>
        <DropdownMenuContent
          side={side}
          align={side === "top" ? "start" : "end"}
          container={container}
          className="w-64 max-w-[calc(100vw-2rem)]"
        >
          <DropdownMenuLabel className="px-2 py-2">
            <span className="block text-sm font-semibold break-words text-heading">{who.title}</span>
            {who.detail && <span className="block text-sm font-normal break-words text-body">{who.detail}</span>}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {links.map(({ href, label, Icon }) => (
            <DropdownMenuItem key={href} asChild>
              <Link href={href}>
                <Icon aria-hidden />
                {label}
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
          {actions.map(({ label, Icon, run }) => (
            <DropdownMenuItem key={label} disabled={running} onSelect={() => startRun(run)}>
              <Icon aria-hidden />
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export type HeaderMenuProps = MenuItems & {
  /** The avatar's accessible name. */
  label: string;
  /** Whose initials, or photo, the avatar shows. */
  avatar: { name: string | null; image?: string | null };
};

/**
 * The journey header's menu: an avatar from 640 px, PhoneMenu below. The server doesn't know the
 * width, so CSS shows one from the first paint; the hidden one is `display: none`, out of the tab
 * order and the accessibility tree.
 */
export function HeaderMenu({ label, avatar, who, links = NONE, actions = NONE }: HeaderMenuProps) {
  return (
    <>
      {/* ml-auto: with nothing else to fill the line, the avatar sits at its end. */}
      <MenuDropdown
        className="relative ml-auto shrink-0 max-sm:hidden"
        who={who}
        links={links}
        actions={actions}
        triggerClassName="grid size-11 cursor-pointer place-items-center rounded-full transition-shadow hover:ring-2 hover:ring-line-brand-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=open]:ring-2 data-[state=open]:ring-line-brand"
        trigger={
          <>
            {/* The name comes from this text alone: the initials are hidden, so they don't read as "A M". */}
            <span className="sr-only">{label}</span>
            <Avatar name={avatar.name} image={avatar.image} size="md" />
          </>
        }
      />
      <PhoneMenu who={who} links={links} actions={actions} />
    </>
  );
}
