"use client";

import { Menu, Moon, Sun, X } from "lucide-react";
import { Link } from "@/components/shared";
import { useState, useTransition } from "react";
import { Button, Container, Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui";
import { NONE, type MenuItems } from "@/features/shell/header-menu/header-menu";
import type { CurrentPage, NavLink } from "@/features/shell/nav/nav";
import { switchMode, useDarkMode } from "@/features/shell/theme-toggle/theme-toggle";
import { HeaderMark } from "@/features/shell/wordmark/wordmark";
import { useMediaQuery } from "@/hooks/use-media-query";

const BAR = "flex h-18 items-center gap-1 max-[359px]:px-3";
const SQUARE =
  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-control text-heading transition-colors hover:bg-card-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/** Up to which width the menu shows: a phone's for the journey, or up to the sidebar's 1024 px. */
const UNTIL = {
  sm: { wider: "(min-width: 640px)", hidden: "sm:hidden" },
  lg: { wider: "(min-width: 1024px)", hidden: "lg:hidden" },
} as const;

/** The top-level pages under their groups' names: `NAV_SECTIONS`. */
type Sections = readonly { group: string; links: readonly NavLink[] }[];

/**
 * The header's menu, a Dialog over the whole screen. Its top bar matches the header's, so the menu
 * seems to take over from it. It closes by itself once the window is wider than `until`.
 */
export function PhoneMenu({
  who,
  sections = NONE,
  current,
  links = NONE,
  actions = NONE,
  home,
  until = "sm",
}: MenuItems & { sections?: Sections; current?: CurrentPage; home?: string; until?: keyof typeof UNTIL }) {
  const [open, setOpen] = useState(false);
  const [running, startRun] = useTransition();
  const dark = useDarkMode();
  // Closed for good, not just hidden, once the window is wider than `until`.
  if (useMediaQuery(UNTIL[until].wider) && open) setOpen(false);
  // Not DialogClose around each link: Next.js's <Link> prevents the click's default, which stops it.
  const close = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger aria-label="Menu" className={`${SQUARE} ml-auto ${UNTIL[until].hidden}`}>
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
          <MenuLinks sections={sections} links={links} current={current} close={close} />
          {/* The header toggle's icons: a moon in light mode, a sun in dark mode, pressed while dark. */}
          <Button variant="row" aria-pressed={dark} onClick={switchMode} className="justify-between gap-4">
            Dark mode
            <Moon className="size-5 dark:hidden" aria-hidden />
            <Sun className="hidden size-5 dark:block" aria-hidden />
          </Button>
          {actions.map(({ label, run, opensDialog }) => (
            <Button
              key={label}
              variant="row"
              disabled={running}
              onClick={() => {
                if (opensDialog) close();
                startRun(run);
              }}
            >
              {label}
            </Button>
          ))}
        </Container>
      </DialogContent>
    </Dialog>
  );
}

/** The menu's links: the top-level pages under their groups' names, then `links`. */
function MenuLinks({
  sections,
  links,
  current,
  close,
}: {
  sections: Sections;
  links: NonNullable<MenuItems["links"]>;
  current?: CurrentPage;
  close: () => void;
}) {
  if (sections.length === 0 && links.length === 0) return null;
  return (
    <nav aria-label="Signed in">
      {sections.map(({ group, links: pages }) => (
        <div key={group} className="pt-6">
          <h3 className="m-0 type-eyebrow text-body">{group}</h3>
          <ul className="m-0 list-none p-0">
            {pages.map(({ href, label, Icon }) => (
              <li key={href}>
                <Button variant="row" asChild className="gap-3 aria-[current=page]:font-bold aria-[current=page]:text-heading">
                  <Link href={href} aria-current={href === current ? "page" : undefined} onClick={close}>
                    <Icon className="size-5" aria-hidden />
                    {label}
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {links.length > 0 && (
        <ul className="m-0 list-none p-0">
          {links.map(({ href, label }) => (
            <li key={href}>
              <Button variant="row" asChild>
                <Link href={href} onClick={close}>
                  {label}
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
