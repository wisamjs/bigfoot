import type { ReactNode } from "react";
import { Card, Container, LoadingRegion, Skeleton } from "@/components/ui";
import { EmptyAddApplicationLink, EmptyState, NotebookBigfoot } from "@/components/shared";
import { AppShell } from "@/features/shell";
import { ReportCardsSkeleton, ReportsView } from "@/features/reports/reports-page/reports-view";
import type { Application, Posting } from "@/lib/applications";
import type { CurrentUser } from "@/lib/current-user";

/**
 * Reports (/reports): how the search is going over 30 days, 90 days, or all time. The route loads
 * the applications and postings; the Pages/Reports stories pass fixed ones.
 */
export function ReportsPage({ user, applications, postings }: { user: CurrentUser; applications: Application[]; postings: Posting[] }) {
  return (
    <ReportsLayout user={user}>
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

/** Shapes where the period control and the cards go; the heading and its line don't wait on data. */
export function ReportsPageSkeleton() {
  return (
    <LoadingRegion label="Loading your reports…">
      <ReportsLayout>
        <Skeleton className="h-11 w-72 max-w-full rounded-control" />
        <ReportCardsSkeleton />
      </ReportsLayout>
    </LoadingRegion>
  );
}

/** The page and its skeleton share this, so they can't drift apart. */
function ReportsLayout({ user, children }: { user?: CurrentUser; children: ReactNode }) {
  return (
    <AppShell user={user} current="/reports">
      <main id="main" className="py-8 sm:pb-16">
        <Container className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 type-page-title text-heading">Reports</h1>
            <p className="m-0 type-lead text-body">How your search is going, from saving a posting to an Offer.</p>
          </div>
          {children}
        </Container>
      </main>
    </AppShell>
  );
}
