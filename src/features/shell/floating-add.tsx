"use client";

import { BriefcaseBusiness, CalendarPlus, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { useMediaQuery } from "@/hooks/use-media-query";
import { ADD_APPLICATION_HREF, ADD_INTERVIEW_HREF } from "@/features/shell/nav";
import { PrefetchRoutes } from "@/features/shell/prefetch-routes";

/** What the + adds, in order: each with its page and icon. */
const ADDS = [
  { href: ADD_APPLICATION_HREF, label: "Add application", Icon: BriefcaseBusiness },
  { href: ADD_INTERVIEW_HREF, label: "Add interview", Icon: CalendarPlus },
] as const;

// The add pages' links wait inside the closed drawer, so no <Link> prefetches them until it opens.
// Prefetched with every signed-in page instead, as the Account page is (BIG-205).
const ADD_HREFS = ADDS.map((add) => add.href);

/**
 * A phone's + (BIG-271), the one way to add there, as the cards' adds are wide screens' only:
 * Material's floating action button, 56 px, 16 px in from the bottom right, in thumb reach, named
 * "Add". It opens a bottom drawer (shadcn Drawer) with Add application and Add interview as large
 * rows, the interview's application not yet chosen; a swipe down, Escape, or the backdrop closes
 * it. The brand fill without the brand button's hover, which a tap would leave stuck dark, and a
 * quick press instead of its 0.3 s transitions. Not shown on wide screens, and it closes by itself
 * if the window widens past a phone's.
 */
export function FloatingAdd() {
  const [open, setOpen] = useState(false);
  if (useMediaQuery("(min-width: 640px)") && open) setOpen(false);
  // Not DrawerClose around each link: Next.js's <Link> prevents the click's default, which stops it.
  const close = () => setOpen(false);

  return (
    <>
      <PrefetchRoutes hrefs={ADD_HREFS} />
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>
          <Button
            aria-label="Add"
            className="fixed right-4 bottom-4 z-40 size-14 cursor-pointer rounded-full p-0 filter-none transition-transform duration-100 active:scale-95 sm:hidden"
          >
            <Plus className="size-6" aria-hidden />
          </Button>
        </DrawerTrigger>
        <DrawerContent>
          <DrawerHeader className="pb-2 text-left">
            <DrawerTitle>Add</DrawerTitle>
            <DrawerDescription className="sr-only">Add an application or an interview.</DrawerDescription>
          </DrawerHeader>
          <ul className="m-0 list-none px-4 pb-6">
            {ADDS.map(({ href, label, Icon }) => (
              <li key={href} className="border-b border-line last:border-b-0">
                <Link
                  href={href}
                  onClick={close}
                  className="flex min-h-16 items-center gap-3 font-medium text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <Icon className="size-5 text-body" aria-hidden />
                  <span className="flex-1">{label}</span>
                  <ChevronRight className="size-4 text-body" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </DrawerContent>
      </Drawer>
    </>
  );
}
