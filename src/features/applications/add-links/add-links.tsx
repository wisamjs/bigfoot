import { Plus } from "lucide-react";
import Link from "next/link";
import { ADD_APPLICATION_HREF, addInterviewHref } from "@/lib/routes";
import { Button } from "@/components/ui";

/**
 * Where an Add sits, which sets its look (buttons.md, Action Hierarchy):
 * - `card`: a Home card's heading row, matching the other card's add: secondary.
 * - `page`: the applications or interviews page's heading row, where adding is the page's main job: brand.
 * Neither is on a phone, where the header's floating + adds instead (BIG-271). An empty state's
 * first Add is `EmptyAddApplicationLink`, at every width.
 */
type AddPlace = "card" | "page";

/** Add application in a heading row: a link to the page that adds one. */
export function AddApplicationLink({ place }: { place: AddPlace }) {
  return (
    <AddLink href={ADD_APPLICATION_HREF} variant={place === "page" ? "brand" : "secondary"}>
      Add application
    </AddLink>
  );
}

/** Add interview in a heading row: a link to the page that adds one, application not yet chosen. */
export function AddInterviewLink({ place }: { place: AddPlace }) {
  return (
    <AddLink href={addInterviewHref()} variant={place === "page" ? "brand" : "secondary"}>
      Add interview
    </AddLink>
  );
}

/**
 * An empty state's Add application ("Add your first application"): a brand button with its full
 * label at every width, as adding is the empty view's main job.
 */
export function EmptyAddApplicationLink({ children = "Add application" }: { children?: string }) {
  return (
    <Button asChild>
      <Link href={ADD_APPLICATION_HREF}>
        <Plus className="size-4" aria-hidden />
        {children}
      </Link>
    </Button>
  );
}

/**
 * An add in a heading row, on its right: a + and its full label. Hidden on a phone, where the
 * header's floating + adds instead (BIG-271).
 */
function AddLink({ href, variant, children }: { href: string; variant: "brand" | "secondary"; children: string }) {
  return (
    <Button asChild variant={variant} className="max-sm:hidden">
      <Link href={href}>
        <Plus className="size-4" aria-hidden />
        {children}
      </Link>
    </Button>
  );
}
