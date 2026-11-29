"use client";

import { BriefcaseBusiness, CalendarPlus, ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ADD_APPLICATION_HREF, ADD_INTERVIEW_HREF } from "@/features/shell/nav";
import { PrefetchRoutes } from "@/features/shell/prefetch-routes";

// The add pages' links wait inside a closed menu, so no <Link> prefetches them until it opens.
// Prefetched with every signed-in page instead, as the Account page is (BIG-205).
const ADD_HREFS = [ADD_APPLICATION_HREF, ADD_INTERVIEW_HREF];

/**
 * The header's + (BIG-271): the app's primary action, so the one way to add, on every signed-in
 * page and at every width. A brand button, "+ Add ▾" on wide screens and the + alone in a 44 px
 * square on a phone, named "Add" either way. It opens a menu with Add Application and Add
 * Interview, the Interview's Application not yet chosen. The menu opens inside the header, so its
 * items are in the banner landmark.
 */
export function AddMenu({ className = "" }: { className?: string }) {
  const [container, setContainer] = useState<HTMLElement | null>(null);

  return (
    <div ref={setContainer} className={`relative shrink-0 ${className}`}>
      <PrefetchRoutes hrefs={ADD_HREFS} />
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button aria-label="Add" className="touch-target max-sm:size-11 max-sm:px-0">
            <Plus className="size-4" aria-hidden />
            <span className="max-sm:hidden" aria-hidden>
              Add
            </span>
            <ChevronDown className="-mr-0.5 size-4 max-sm:hidden" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" container={container}>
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
