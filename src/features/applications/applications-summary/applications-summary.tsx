"use client";

import { Link } from "@/components/shared";
import { Button } from "@/components/ui";
import { SummaryLine } from "@/features/shell";
import { useGhosted } from "@/features/applications/use-ghosted/use-ghosted";
import { applicationsSummary, type Application } from "@/lib/applications";
import { REPORTS_HREF } from "@/lib/routes";

/**
 * The applications page's summary line: "12 Active · 7 ghosted · 1 Offer · 4 Closed · Reports". The
 * ghosted count joins once the browser knows the viewer's day.
 */
export function ApplicationsSummary({ applications }: { applications: Application[] }) {
  const ghosted = useGhosted(applications);
  return (
    <SummaryLine
      counts={applicationsSummary(applications, ghosted ?? undefined)}
      end={
        <Button variant="inline" asChild>
          <Link href={REPORTS_HREF}>Reports</Link>
        </Button>
      }
    />
  );
}
