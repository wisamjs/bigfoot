import { Plus } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button-classes";
import { ADD_APPLICATION_HREF, addInterviewHref } from "@/features/applications/routes";

/**
 * Where Add Application sits, which sets its look (buttons.md, Action Hierarchy):
 * - `card`: a Home card's heading row, matching Add Interview beside its own: secondary.
 * - `page`: the Applications page's heading row, where adding is the page's main job: brand.
 * Neither is on a phone, where the header's floating + adds instead (BIG-271). An empty state's
 * first Add is `EmptyAddApplicationLink`, at every width.
 */
type AddApplicationPlace = "card" | "page";

/** Add Application in a heading row: a link to the page that adds one. */
export function AddApplicationLink({ place }: { place: AddApplicationPlace }) {
  return (
    <AddLink href={ADD_APPLICATION_HREF} variant={place === "page" ? "brand" : "secondary"}>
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
 * An add in a heading row, on its right: a + and its full label. Hidden on a phone, where the
 * header's floating + adds instead (BIG-271).
 */
function AddLink({ href, variant, children }: { href: string; variant: "brand" | "secondary"; children: string }) {
  return (
    <Link href={href} className={`${buttonClasses(variant)} max-sm:hidden`}>
      <Plus className="size-4" aria-hidden />
      {children}
    </Link>
  );
}
