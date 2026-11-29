"use client";

import { ArrowUpDown, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { APPLICATION_SORT_LABELS, APPLICATION_SORTS, parseApplicationSort, type ApplicationSort } from "@/lib/applications";

/**
 * The applications list's "Sort by" menu (BIG-209), on a phone, where the table's column headers
 * are hidden: a menu like Mark done…. Its button reads "Sort: Progress", the current sort after the
 * colon, so it can't be taken for the filter beside it (BIG-259). Its text is its name, as a name
 * must hold the text on screen (WCAG 2.5.3).
 */
export function SortMenu({ sort, onSort }: { sort: ApplicationSort; onSort: (sort: ApplicationSort) => void }) {
  // The menu opens inside the page's main landmark, not at the end of <body>.
  const [container, setContainer] = useState<HTMLElement | null>(null);
  return (
    <div ref={setContainer} className="relative sm:hidden">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary">
            <ArrowUpDown className="size-4" aria-hidden />
            Sort: {APPLICATION_SORT_LABELS[sort]}
            <ChevronDown className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" container={container}>
          <DropdownMenuLabel>Sort by</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={sort} onValueChange={(value) => onSort(parseApplicationSort(value))}>
            {APPLICATION_SORTS.map((option) => (
              <DropdownMenuRadioItem key={option} value={option}>
                {APPLICATION_SORT_LABELS[option]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
