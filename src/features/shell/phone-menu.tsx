"use client";

import { Menu, Moon, Sun, X } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { signOutAction } from "@/app/actions";
import { Container } from "@/components/ui/container";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { NAV_LINKS, type CurrentPage } from "@/features/shell/nav";
import { switchMode, useDarkMode } from "@/features/shell/theme-toggle";
import { Wordmark } from "@/features/shell/wordmark";
import { useMediaQuery } from "@/hooks/use-media-query";
import type { CurrentUser } from "@/lib/dal";

const BAR = "flex h-[72px] items-center gap-1 max-[359px]:px-3";
const SQUARE =
  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-control text-heading transition-colors hover:bg-card-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const ROW =
  "flex min-h-16 w-full items-center border-b border-line type-section font-medium text-body transition-colors hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/**
 * The header's menu on a phone (BIG-262): the three lines open a panel over the whole screen. Its
 * top bar matches the header's, Bigfoot and an X where the three lines were, so the menu seems to
 * take over from the header. Under it, who is signed in, then Home, Applications, and Account as
 * large rows, `current` marked, then Dark mode with its moon or sun (BIG-271), and Sign out.
 *
 * A Dialog: focus stays inside, the page behind is inert, and Escape or the X closes it, with focus
 * back on the three lines. Following a link closes it too. It closes by itself if the window widens
 * past a phone's, where the header has the pills and the avatar instead.
 */
export function PhoneMenu({ user, current }: { user: CurrentUser; current?: CurrentPage }) {
  const [open, setOpen] = useState(false);
  const [signingOut, startSignOut] = useTransition();
  const dark = useDarkMode();
  // Closed for good, not just hidden, once the window is wider than a phone's.
  if (useMediaQuery("(min-width: 640px)") && open) setOpen(false);
  // Not DialogClose around each link: Next.js's <Link> prevents the click's default, which stops it.
  const close = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger aria-label="Menu" className={`${SQUARE} ml-auto sm:hidden`}>
        <Menu className="size-5" aria-hidden />
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        overlayClassName="hidden"
        className="inset-0 top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col overflow-y-auto rounded-none border-0 bg-card p-0 shadow-none"
      >
        <DialogTitle className="sr-only">Menu</DialogTitle>
        <div className="border-b border-line">
          <Container className={BAR}>
            <Link href="/home" aria-label="Bigfoot home" onClick={close} className="touch-target min-w-11 shrink-0 rounded-control">
              <Wordmark compact mark="bigfoot" />
            </Link>
            <DialogClose aria-label="Close menu" className={`${SQUARE} ml-auto`}>
              <X className="size-5" aria-hidden />
            </DialogClose>
          </Container>
        </div>
        <Container className="flex flex-col py-6 max-[359px]:px-3">
          <p className="m-0 pb-4">
            <span className="block font-semibold break-words text-heading">{user.name}</span>
            <span className="block type-meta break-words text-body">{user.email}</span>
          </p>
          <nav aria-label="Signed in" className="border-t border-line">
            <ul className="m-0 list-none p-0">
              {[...NAV_LINKS, { href: "/account", label: "Account" } as const].map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={href === current ? "page" : undefined}
                    onClick={close}
                    className={`${ROW} aria-[current=page]:font-bold aria-[current=page]:text-heading`}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {/* The header toggle's icons (BIG-251): a moon in light mode, a sun in dark mode, pressed while dark. */}
          <button type="button" aria-pressed={dark} onClick={switchMode} className={`${ROW} cursor-pointer justify-between gap-4`}>
            Dark mode
            <Moon className="size-5 dark:hidden" aria-hidden />
            <Sun className="hidden size-5 dark:block" aria-hidden />
          </button>
          <button
            type="button"
            disabled={signingOut}
            onClick={() => startSignOut(() => signOutAction())}
            className={`${ROW} cursor-pointer disabled:cursor-default disabled:opacity-50`}
          >
            Sign out
          </button>
        </Container>
      </DialogContent>
    </Dialog>
  );
}
