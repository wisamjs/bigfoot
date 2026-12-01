"use client";

import { ArrowUpDown, ChevronDown } from "lucide-react";
import { useState } from "react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui";
import { APPLICATION_SORT_LABELS, APPLICATION_SORTS, parseApplicationSort, type ApplicationSort } from "@/lib/applications";

/**
 * On a phone, where the table's column headers are hidden. Its button shows the current sort, so it
 * can't be taken for the filter beside it; its text is its name, as WCAG 2.5.3 asks.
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
