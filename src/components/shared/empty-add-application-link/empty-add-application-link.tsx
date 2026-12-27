import { Bookmark, Plus } from "lucide-react";
import { Link } from "@/components/shared/app-link/app-link";
import { ADD_APPLICATION_HREF, SAVE_POSTING_HREF } from "@/lib/routes";
import { Button } from "@/components/ui";

/**
 * A brand button with its full label at every width, as adding is the empty view's main job; cards
 * and page headings have no adds of their own. `saves="posting"` is the empty postings list's.
 */
export function EmptyAddApplicationLink({
  saves = "application",
  children = saves === "posting" ? "Save posting" : "Add application",
}: {
  saves?: "application" | "posting";
  children?: string;
}) {
  const Icon = saves === "posting" ? Bookmark : Plus;
  return (
    <Button asChild>
      <Link href={saves === "posting" ? SAVE_POSTING_HREF : ADD_APPLICATION_HREF}>
        <Icon className="size-4" aria-hidden />
        {children}
      </Link>
    </Button>
  );
}
