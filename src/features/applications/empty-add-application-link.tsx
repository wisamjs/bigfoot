import { Plus } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button-classes";
import { ADD_APPLICATION_HREF } from "@/features/applications/routes";

/**
 * An empty state's Add Application ("Add your first Application"): a brand button with its full
 * label at every width, as adding is the empty view's main job. Everywhere else, adding is the
 * header's + (BIG-271).
 */
export function EmptyAddApplicationLink({ children = "Add Application" }: { children?: string }) {
  return (
    <Link href={ADD_APPLICATION_HREF} className={buttonClasses("brand")}>
      <Plus className="size-4" aria-hidden />
      {children}
    </Link>
  );
}
