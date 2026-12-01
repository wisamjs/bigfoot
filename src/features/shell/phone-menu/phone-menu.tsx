"use client";

import { Menu, Moon, Sun, X } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button, Container, Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui";
import { NONE, type HeaderMenuProps } from "@/features/shell/header-menu/header-menu";
import { switchMode, useDarkMode } from "@/features/shell/theme-toggle/theme-toggle";
import { HeaderMark } from "@/features/shell/wordmark/wordmark";
import { useMediaQuery } from "@/hooks/use-media-query";

const BAR = "flex h-18 items-center gap-1 max-[359px]:px-3";
const SQUARE =
  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-control text-heading transition-colors hover:bg-card-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/**
 * The header's menu on a phone (BIG-262): the three lines open a panel over the whole screen. Its
 * top bar matches the header's, Bigfoot and an X where the three lines were, so the menu seems to
 * take over from the header. Under it, `who`, then `pages` and `links` as large rows, `current`
 * marked, then Dark mode with its moon or sun (BIG-271), and `action`. On signed-in pages that is
 * the job seeker, Home, postings, applications, interviews, Account, and Sign out; on the journey
 * (BIG-329), its share info and Lock, with no page rows.
 *
 * A Dialog: focus stays inside, the page behind is inert, and Escape or the X closes it, with focus
 * back on the three lines. Following a link closes it too. It closes by itself if the window widens
 * past a phone's, where the header has the pills and the avatar instead.
 */
export function PhoneMenu({ who, pages = NONE, current, links = NONE, action, home }: Omit<HeaderMenuProps, "label" | "avatar">) {
  const [open, setOpen] = useState(false);
  const [running, startRun] = useTransition();
  const dark = useDarkMode();
  // Closed for good, not just hidden, once the window is wider than a phone's.
  if (useMediaQuery("(min-width: 640px)") && open) setOpen(false);
  // Not DialogClose around each link: Next.js's <Link> prevents the click's default, which stops it.
  const close = () => setOpen(false);
  const rows = [...pages, ...links];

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
            <HeaderMark home={home} onClick={close} />
            <DialogClose aria-label="Close menu" className={`${SQUARE} ml-auto`}>
              <X className="size-5" aria-hidden />
            </DialogClose>
          </Container>
        </div>
        <Container className="flex flex-col py-6 max-[359px]:px-3">
          <p className="m-0 border-b border-line pb-4">
            <span className="block font-semibold break-words text-heading">{who.title}</span>
            {who.detail && <span className="block type-meta break-words text-body">{who.detail}</span>}
          </p>
          {rows.length > 0 && (
            <nav aria-label="Signed in">
              <ul className="m-0 list-none p-0">
                {rows.map(({ href, label }) => (
                  <li key={href}>
                    <Button variant="row" asChild className="aria-[current=page]:font-bold aria-[current=page]:text-heading">
                      <Link href={href} aria-current={href === current ? "page" : undefined} onClick={close}>
                        {label}
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {/* The header toggle's icons (BIG-251): a moon in light mode, a sun in dark mode, pressed while dark. */}
          <Button variant="row" aria-pressed={dark} onClick={switchMode} className="justify-between gap-4">
            Dark mode
            <Moon className="size-5 dark:hidden" aria-hidden />
            <Sun className="hidden size-5 dark:block" aria-hidden />
          </Button>
          {action && (
            <Button variant="row" disabled={running} onClick={() => startRun(action.run)}>
              {action.label}
            </Button>
          )}
        </Container>
      </DialogContent>
    </Dialog>
  );
}
