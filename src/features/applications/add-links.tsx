import { Plus } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button-classes";
import { ADD_APPLICATION_HREF, addInterviewHref } from "@/features/applications/routes";

/**
 * Add Application in the Applications page's heading row, a link to the page that adds one: brand,
 * as adding is that page's main job (buttons.md, Action Hierarchy), with the + alone on a phone
 * (`AddLink`). An empty state's first Add is `EmptyAddApplicationLink`.
 */
export function AddApplicationLink() {
  return (
    <AddLink href={ADD_APPLICATION_HREF} variant="brand">
      Add Application
    </AddLink>
  );
}

/** The Interviews card's Add Interview, in its heading row: a link to the page that adds one, Application not yet chosen. */
export function AddInterviewLink() {
  return (
    <AddLink href={addInterviewHref()} variant="secondary">
      Add Interview
    </AddLink>
  );
}

/**
 * An empty state's Add Application ("Add your first Application"): a brand button with its full
 * label at every width, as adding is the empty view's main job.
 */
export function EmptyAddApplicationLink({ children = "Add Application" }: { children?: string }) {
  return (
    <Link href={ADD_APPLICATION_HREF} className={buttonClasses("brand")}>
      <Plus className="size-4" aria-hidden />
      {children}
    </Link>
  );
}

/**
 * An add in a heading row, on its right: a + and its full label, or below `sm`, where a phone's row
 * has no room for both beside the heading, the + alone in a 44 px square. The label stays in the
 * DOM as the link's accessible name.
 */
function AddLink({ href, variant, children }: { href: string; variant: "brand" | "secondary"; children: string }) {
  return (
    <Link href={href} className={`${buttonClasses(variant)} max-sm:size-11 max-sm:px-0`}>
      <Plus className="size-4" aria-hidden />
      <span className="max-sm:sr-only">{children}</span>
    </Link>
  );
}
