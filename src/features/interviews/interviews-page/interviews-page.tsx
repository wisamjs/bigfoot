import type { ReactElement, ReactNode } from "react";
import { AddInterviewLink } from "@/features/applications";
import { InterviewLists, InterviewListsSkeleton } from "@/features/interviews/interview-lists/interview-lists";
import { AppFooter, AppHeader, SummaryLine } from "@/features/shell";
import { Container, LoadingRegion, Skeleton } from "@/components/ui";
import {
  getCalendarInterviews,
  getCompleted,
  getStats,
  getUnscheduled,
  getUpcoming,
  interviewsSummary,
  type Application,
} from "@/lib/applications";
import type { CurrentUser } from "@/lib/current-user";

/**
 * The interviews page (/interviews, BIG-308): every interview still ahead, or every one over, beside
 * the month calendar. The route loads the applications; the Pages/Interviews stories pass fixed ones.
 */
export function InterviewsPage({ user, applications }: { user: CurrentUser; applications: Application[] }) {
  return (
    <InterviewsLayout
      header={<AppHeader user={user} current="/interviews" />}
      summary={<SummaryLine counts={interviewsSummary(applications)} />}
      add={<AddInterviewLink place="page" />}
    >
      <InterviewLists
        upcoming={getUpcoming(applications)}
        unscheduled={getUnscheduled(applications)}
        completed={getCompleted(applications)}
        calendar={getCalendarInterviews(applications)}
        waiting={getStats(applications).waiting}
      />
    </InterviewsLayout>
  );
}

/**
 * The page with skeleton shapes wherever the job seeker's data goes. Text that doesn't wait on
 * data, the heading and the switch's label, is real.
 */
export function InterviewsPageSkeleton() {
  return (
    <LoadingRegion label="Loading your interviews…">
      <InterviewsLayout
        header={<AppHeader current="/interviews" />}
        summary={
          <p className="m-0">
            <Skeleton className="inline-block h-4 w-56 max-w-full align-middle" />
          </p>
        }
        add={<Skeleton className="h-11 w-40 max-sm:hidden" />}
      >
        <InterviewListsSkeleton />
      </InterviewsLayout>
    </LoadingRegion>
  );
}

/**
 * The page's layout, shared by the page and its skeleton so they can't drift apart: the heading,
 * with Add interview on its right, the summary line, then the lists, as the applications page is laid out.
 */
function InterviewsLayout({
  header,
  summary,
  add,
  children,
}: {
  header: ReactNode;
  summary: ReactNode;
  add: ReactElement;
  children: ReactNode;
}) {
  return (
    <>
      {header}
      <main id="main" className="py-8 sm:pb-16">
        <Container className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-4">
              <h1 className="m-0 type-page-title text-heading">Interviews</h1>
              {add}
            </div>
            {summary}
          </div>
          {children}
        </Container>
      </main>
      <AppFooter />
    </>
  );
}
