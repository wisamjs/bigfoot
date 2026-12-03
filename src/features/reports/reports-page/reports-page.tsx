import type { ReactNode } from "react";
import { Card, Container, LoadingRegion, Skeleton, TextSkeleton } from "@/components/ui";
import { EmptyAddApplicationLink, EmptyState, NotebookBigfoot } from "@/components/shared";
import { AppShell } from "@/features/shell";
import { ReportCardsSkeleton, ReportsLead, ReportsView } from "@/features/reports/reports-view/reports-view";
import type { Application, Posting } from "@/lib/applications";
import type { CurrentUser } from "@/lib/current-user";

/**
 * Reports (/reports): what to do this week, how the search is going, and what's working, in three
 * tabs. The route loads the applications and postings; the Pages/Reports stories pass fixed ones.
 */
export function ReportsPage({ user, applications, postings }: { user: CurrentUser; applications: Application[]; postings: Posting[] }) {
  return (
    <ReportsLayout user={user} lead={<ReportsLead />}>
      {applications.length === 0 ? (
        <Card edge="brand">
          <EmptyState
            illustration={<NotebookBigfoot className="h-auto w-65 max-w-full" />}
            heading="Nothing to report yet"
            level={2}
            action={<EmptyAddApplicationLink />}
          >
            Reports fill in once you add applications.
          </EmptyState>
        </Card>
      ) : (
        <ReportsView applications={applications} postings={postings} />
      )}
    </ReportsLayout>
  );
}

/**
 * Shapes where the tabs and the cards go; the heading doesn't wait on data. The line under it names
 * the tab, read from the URL in the browser, so it's a shape too.
 */
export function ReportsPageSkeleton() {
  return (
    <LoadingRegion label="Loading your reports…">
      <ReportsLayout lead={<TextSkeleton className="w-64 max-w-full" />}>
        <Skeleton className="h-12 w-full rounded-control" />
        <ReportCardsSkeleton />
      </ReportsLayout>
    </LoadingRegion>
  );
}

/** The page and its skeleton share this, so they can't drift apart. */
function ReportsLayout({ user, lead, children }: { user?: CurrentUser; lead: ReactNode; children: ReactNode }) {
  return (
    <AppShell user={user} current="/reports">
      <main id="main" className="py-8 sm:pb-16">
        <Container className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 type-page-title text-heading">Reports</h1>
            {lead}
          </div>
          {children}
        </Container>
      </main>
    </AppShell>
  );
}
