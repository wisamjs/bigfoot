import type { ReactNode } from "react";
import { AppFooter, AppHeader } from "@/features/shell";
import { AddInterviewLink, NextInterviewCard } from "@/features/applications";
import { HomeApplications, HomeApplicationsSkeleton } from "@/features/home/home-applications/home-applications";
import { InterviewCalendar, InterviewCalendarSkeleton } from "@/features/home/interview-calendar/interview-calendar";
import { Card, CardAction, CardHeader, CardTitle, Container, LoadingRegion, Skeleton } from "@/components/ui";
import { getCalendarInterviews, getUnscheduled, getStats, nextUp, prepTakeaways, type Application } from "@/lib/applications";
import type { CurrentUser } from "@/lib/current-user";

/**
 * Home (/home) for a job seeker's applications: the route loads them, and
 * the Pages/Home stories pass fixed ones (BIG-203).
 */
export function HomePage({ user, applications }: { user: CurrentUser; applications: Application[] }) {
  const next = nextUp(applications);

  return (
    <HomeLayout
      header={<AppHeader user={user} current="/home" />}
      nextUp={
        next && (
          <NextInterviewCard
            on="home"
            app={next.application}
            interview={next.interview}
            lookBack={{ takeaways: prepTakeaways(applications, next.application, next.interview), theyAsked: null }}
          />
        )
      }
      applications={<HomeApplications applications={applications} />}
      interviews={
        <InterviewCalendar
          interviews={getCalendarInterviews(applications)}
          unscheduled={getUnscheduled(applications)}
          waiting={getStats(applications).waiting}
        />
      }
      addInterview={<AddInterviewLink />}
    />
  );
}

/**
 * Home with skeleton shapes wherever the job seeker's data goes (BIG-73). Text that
 * doesn't wait on data, such as the headings, is real.
 */
export function HomePageSkeleton() {
  return (
    <LoadingRegion label="Loading Home…">
      <HomeLayout
        header={<AppHeader current="/home" />}
        nextUp={null}
        applications={<HomeApplicationsSkeleton />}
        interviews={<InterviewCalendarSkeleton />}
        addInterview={<Skeleton className="h-11 w-40 max-sm:hidden" />}
      />
    </LoadingRegion>
  );
}

/**
 * Home's layout (BIG-173), shared by the page and its skeleton so they can't drift apart:
 * a screen-reader heading, then the applications card, with the next up card above it (BIG-183),
 * beside the interviews card on wide screens, one above the other on narrow ones.
 */
function HomeLayout({
  header,
  nextUp,
  applications,
  interviews,
  addInterview,
}: {
  header: ReactNode;
  nextUp: ReactNode;
  applications: ReactNode;
  interviews: ReactNode;
  addInterview: ReactNode;
}) {
  return (
    <>
      {header}
      <main id="main" className="py-8 sm:pb-16">
        <Container className="flex flex-col gap-6">
          {/* No visible heading or summary line (BIG-262): Home opens on its cards, and the
              header's current pill names it. The heading stays for screen readers. */}
          <h1 className="sr-only">Home</h1>
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_23.75rem]">
            <div className="flex min-w-0 flex-col gap-6">
              {nextUp}
              {applications}
            </div>
            <Card edge="brand" asChild>
              <section aria-labelledby="interviews-title" className="flex min-w-0 flex-col">
                <CardHeader>
                  <CardTitle id="interviews-title">Interviews</CardTitle>
                  <CardAction>{addInterview}</CardAction>
                </CardHeader>
                {interviews}
              </section>
            </Card>
          </div>
        </Container>
      </main>
      <AppFooter />
    </>
  );
}
