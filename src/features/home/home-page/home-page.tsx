import type { ReactNode } from "react";
import { cn } from "cn";
import { AppFooter, AppHeader } from "@/features/shell";
import { AddInterviewLink, NextInterviewCard, NextInterviewCardSkeleton, NoApplications } from "@/features/applications";
import { UpcomingInterviews, UpcomingInterviewsSkeleton } from "@/features/interviews";
import { Card, CardAction, CardHeader, CardTitle, Container, LoadingRegion, Skeleton } from "@/components/ui";
import { getStats, getUpcoming, prepTakeaways, type Application } from "@/lib/applications";
import type { CurrentUser } from "@/lib/current-user";

/**
 * Home (/home) for a job seeker's applications: the route loads them, and
 * the Pages/Home stories pass fixed ones (BIG-203).
 *
 * Home is for what's coming next (BIG-269): the next up card, the soonest upcoming interview, beside
 * the interviews card, which lists the few after it and links to the interviews page. The
 * applications page holds the applications, so Home has no card of them; with none yet, Home is
 * Bigfoot and a way to add the first.
 */
export function HomePage({ user, applications }: { user: CurrentUser; applications: Application[] }) {
  const header = <AppHeader user={user} current="/home" />;
  if (applications.length === 0) {
    return (
      <HomeLayout header={header} nextUp={null}>
        <Card edge="brand">
          <NoApplications />
        </Card>
      </HomeLayout>
    );
  }

  const upcoming = getUpcoming(applications);
  const next = upcoming[0];
  return (
    <HomeLayout
      header={header}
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
    >
      <InterviewsCard addInterview={<AddInterviewLink place="card" />}>
        <UpcomingInterviews upcoming={upcoming} waiting={getStats(applications).waiting} />
      </InterviewsCard>
    </HomeLayout>
  );
}

/**
 * Home with skeleton shapes wherever the job seeker's data goes (BIG-73), laid out as Home usually
 * is: the next up card beside the interviews card. Text that doesn't wait on data, such as the
 * headings, is real.
 */
export function HomePageSkeleton() {
  return (
    <LoadingRegion label="Loading Home…">
      <HomeLayout header={<AppHeader current="/home" />} nextUp={<NextInterviewCardSkeleton />}>
        <InterviewsCard addInterview={<Skeleton className="h-11 w-40 max-sm:hidden" />}>
          <UpcomingInterviewsSkeleton />
        </InterviewsCard>
      </HomeLayout>
    </LoadingRegion>
  );
}

/**
 * Home's layout (BIG-173), shared by the page and its skeleton so they can't drift apart: a
 * screen-reader heading, then the next up card beside `children` on wide screens, above it on narrow
 * ones (BIG-269). With no next up card, `children` takes the whole row, leaving no empty column.
 */
function HomeLayout({ header, nextUp, children }: { header: ReactNode; nextUp: ReactNode; children: ReactNode }) {
  return (
    <>
      {header}
      <main id="main" className="py-8 sm:pb-16">
        <Container className="flex flex-col gap-6">
          {/* No visible heading or summary line (BIG-262): Home opens on its cards, and the
              header's current pill names it. The heading stays for screen readers. */}
          <h1 className="sr-only">Home</h1>
          <div className={cn("grid items-start gap-6", nextUp && "lg:grid-cols-[minmax(0,1fr)_23.75rem]")}>
            {nextUp}
            {children}
          </div>
        </Container>
      </main>
      <AppFooter />
    </>
  );
}

/** The interviews card: its title and Add interview over `children`, what's booked after the next up card. */
function InterviewsCard({ addInterview, children }: { addInterview: ReactNode; children: ReactNode }) {
  return (
    <Card edge="brand" asChild>
      <section aria-labelledby="interviews-title" className="flex min-w-0 flex-col overflow-hidden">
        <CardHeader>
          <CardTitle id="interviews-title">Interviews</CardTitle>
          <CardAction>{addInterview}</CardAction>
        </CardHeader>
        {children}
      </section>
    </Card>
  );
}
