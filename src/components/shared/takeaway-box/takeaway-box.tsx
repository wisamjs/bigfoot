import { Lightbulb } from "lucide-react";
import type { ReactNode } from "react";

/**
 * A takeaway for next time shown where it applies, as a list item: a lightbulb, where it came
 * from, then the takeaway. On an interview's prep and on Reports.
 */
export function TakeawayBox({ source, children }: { source: ReactNode; children: string }) {
  return (
    <li className="flex min-w-0 gap-3 rounded-card bg-surface p-4">
      <Lightbulb className="mt-0.5 size-5 shrink-0 text-fg-brand" aria-hidden />
      <div className="min-w-0">
        <p className="m-0 text-sm text-body">{source}</p>
        <p className="m-0 mt-1 text-base break-words text-heading">{children}</p>
      </div>
    </li>
  );
}
