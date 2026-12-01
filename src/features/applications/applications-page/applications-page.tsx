import type { ReactNode } from "react";
import { ApplicationListSkeleton } from "@/features/applications/application-list/application-list";
import { ApplicationsCard, FilteredApplications } from "@/features/applications/filtered-applications/filtered-applications";
import { AppFooter, AppHeader, SummaryLine } from "@/features/shell";
import { Container, LoadingRegion, Skeleton } from "@/components/ui";
import { applicationsSummary, type Application } from "@/lib/applications";
import type { CurrentUser } from "@/lib/current-user";

/**
 * The applications page (/applications, BIG-252): every application the job seeker has applied to,
 * filtered by progress and sorted, in one table. Postings have a page of their own (BIG-305). The route
 * loads them; the Pages/Applications stories pass fixed ones.
 */
export function ApplicationsPage({ user, applications }: { user: CurrentUser; applications: Application[] }) {
  return (
    <ApplicationsLayout
      header={<AppHeader user={user} current="/applications" />}
      summary={<SummaryLine counts={applicationsSummary(applications)} />}
    >
      <FilteredApplications applications={applications} />
    </ApplicationsLayout>
  );
}

/**
 * The page with skeleton shapes wherever the job seeker's data goes. Text that doesn't wait on
 * data, the heading and the filter's label, is real.
 */
export function ApplicationsPageSkeleton() {
  return (
    <LoadingRegion label="Loading your applications…">
      <ApplicationsLayout
        header={<AppHeader current="/applications" />}
        summary={
          <p className="m-0">
            <Skeleton className="inline-block h-4 w-56 max-w-full align-middle" />
          </p>
        }
      >
        <div className="hidden items-center gap-3 lg:flex">
          <span className="text-sm font-medium text-heading">Progress</span>
          <Skeleton className="h-11 w-152 max-w-full" />
        </div>
        <ApplicationsCard label="Applications">
          <div className="flex flex-wrap gap-3 p-4 lg:hidden">
            <Skeleton className="h-11 w-28" />
            <Skeleton className="h-11 w-24" />
          </div>
          <div className="pb-2">
            <ApplicationListSkeleton flush />
          </div>
        </ApplicationsCard>
      </ApplicationsLayout>
    </LoadingRegion>
  );
}

/**
 * The page's layout, shared by the page and its skeleton so they can't drift apart: the heading, the
 * summary line, then the filter and the card. No add in the heading: the header's + adds (BIG-272).
 */
function ApplicationsLayout({ header, summary, children }: { header: ReactNode; summary: ReactNode; children: ReactNode }) {
  return (
    <>
      {header}
      <main id="main" className="py-8 sm:pb-16">
        <Container className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 type-page-title text-heading">Applications</h1>
            {summary}
          </div>
          {children}
        </Container>
      </main>
      <AppFooter />
    </>
  );
}
