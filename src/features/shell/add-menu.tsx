"use client";

import { BriefcaseBusiness, CalendarPlus, ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ADD_APPLICATION_HREF, ADD_INTERVIEW_HREF } from "@/features/shell/nav";
import { PrefetchRoutes } from "@/features/shell/prefetch-routes";
import { useMediaQuery } from "@/hooks/use-media-query";

// The add pages' links wait inside a closed menu, so no <Link> prefetches them until it opens.
// Prefetched with every signed-in page instead, as the Account page is (BIG-205).
const ADD_HREFS = [ADD_APPLICATION_HREF, ADD_INTERVIEW_HREF];

/**
 * The header's + (BIG-271): the app's primary action, so the one way to add, on every signed-in
 * page. A brand button: "+ Add ▾" in the header on wide screens; on a phone, a round + floating at
 * the screen's bottom right, within thumb reach, or with `floating` off (an Add page, whose sticky
 * Save bar sits there) not shown. Named "Add" either way. It opens a menu with Add Application and
 * Add Interview, the Interview's Application not yet chosen; on a phone it opens above the +. The
 * menu opens inside the header, so its items are in the banner landmark.
 */
export function AddMenu({ floating }: { floating: boolean }) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const phone = useMediaQuery("(max-width: 639px)");

  return (
    <div ref={setContainer} className={`relative shrink-0 ${floating ? "" : "max-sm:hidden"}`}>
      <PrefetchRoutes hrefs={ADD_HREFS} />
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label="Add"
            className="touch-target max-sm:fixed max-sm:right-4 max-sm:bottom-[calc(1rem+env(safe-area-inset-bottom))] max-sm:z-40 max-sm:size-14 max-sm:rounded-full max-sm:px-0 max-sm:shadow-lg"
          >
            <Plus className="size-4 max-sm:size-6" aria-hidden />
            <span className="max-sm:hidden" aria-hidden>
              Add
            </span>
            <ChevronDown className="-mr-0.5 size-4 max-sm:hidden" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side={phone ? "top" : "bottom"} sideOffset={8} container={container}>
          <DropdownMenuItem asChild>
            <Link href={ADD_APPLICATION_HREF}>
              <BriefcaseBusiness aria-hidden />
              Add Application
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={ADD_INTERVIEW_HREF}>
              <CalendarPlus aria-hidden />
              Add Interview
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
