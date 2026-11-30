import { Plus } from "lucide-react";
import Link from "next/link";
import { ADD_APPLICATION_HREF } from "@/lib/routes";
import { Button } from "@/components/ui";

/**
 * An empty state's Add application ("Add your first application"): a brand button with its full
 * label at every width, as adding is the empty view's main job. Cards and page headings have no
 * adds of their own; the header's + adds everywhere else (BIG-271, BIG-272).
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
