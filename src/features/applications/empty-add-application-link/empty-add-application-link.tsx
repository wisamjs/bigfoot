import { Bookmark, Plus } from "lucide-react";
import Link from "next/link";
import { ADD_APPLICATION_HREF, SAVE_POSTING_HREF } from "@/lib/routes";
import { Button } from "@/components/ui";

/**
 * An empty state's Add application ("Add your first application"): a brand button with its full
 * label at every width, as adding is the empty view's main job. Cards and page headings have no
 * adds of their own; the header's + adds everywhere else (BIG-271, BIG-272). `saves="posting"` is the
 * empty postings list's Save posting, which opens Add application with Save posting as its brand
 * button (BIG-305).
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
