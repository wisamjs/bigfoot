import type { ReactElement, ReactNode } from "react";
import { cn } from "cn";
import { AppShell } from "@/features/shell";
import { NudgeCard } from "@/features/home/nudge-card/nudge-card";
import { NextInterviewCard, NextInterviewCardSkeleton, NoApplications } from "@/features/applications";
import { UpcomingInterviews, UpcomingInterviewsSkeleton } from "@/features/interviews";
import { Card, CardHeader, CardTitle, Container, LoadingRegion } from "@/components/ui";
import { getStats, getUpcoming, prepTakeaways, type Application } from "@/lib/applications";
import type { CurrentUser } from "@/lib/current-user";

/**
 * Home is for what's coming next: the next up card beside the interviews card, then the nudge. The
 * applications page holds the applications, so Home has no card of them.
 */
export function HomePage({ user, applications }: { user: CurrentUser; applications: Application[] }) {
  if (applications.length === 0) {
    return (
      <HomeLayout user={user} nextUp={null}>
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
      user={user}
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
      nudge={<NudgeCard applications={applications} />}
    >
      <InterviewsCard>
        <UpcomingInterviews upcoming={upcoming} waiting={getStats(applications).waiting} />
      </InterviewsCard>
    </HomeLayout>
  );
}

/**
 * Home with skeleton shapes wherever the job seeker's data goes, laid out as Home usually
 * is: the next up card beside the interviews card. Text that doesn't wait on data, such as the
 * headings, is real.
 */
export function HomePageSkeleton() {
  return (
    <LoadingRegion label="Loading Home…">
      <HomeLayout nextUp={<NextInterviewCardSkeleton />}>
        <InterviewsCard>
          <UpcomingInterviewsSkeleton />
        </InterviewsCard>
      </HomeLayout>
    </LoadingRegion>
  );
}

/**
 * Home's layout, shared by the page and its skeleton so they can't drift apart. With no next up card,
 * `children` takes the whole row; the `nudge` sits above `children` under 1024 px, under both from there.
 */
function HomeLayout({
  user,
  nextUp,
  nudge,
  children,
}: {
  user?: CurrentUser;
  nextUp: ReactNode;
  nudge?: ReactElement;
  children: ReactNode;
}) {
  return (
    <AppShell user={user} current="/home">
      <main id="main" className="py-8 sm:pb-16">
        <Container className="flex flex-col gap-6">
          {/* No visible heading or summary line: Home opens on its cards, and the
              sidebar's marked Home names it. The heading stays for screen readers. */}
          <h1 className="sr-only">Home</h1>
          <div className={cn("grid items-start gap-6", nextUp && "xl:grid-cols-[minmax(0,1fr)_23.75rem]")}>
            {nextUp}
            {nudge !== undefined && <div className={cn("min-w-0 empty:hidden lg:order-last", nextUp && "xl:col-span-2")}>{nudge}</div>}
            {children}
          </div>
        </Container>
      </main>
    </AppShell>
  );
}

/**
 * The interviews card: its title over `children`, what's booked after the next up card. No add of
 * its own: the shell's + adds.
 */
function InterviewsCard({ children }: { children: ReactNode }) {
  return (
    <Card edge="brand" asChild>
      <section aria-labelledby="interviews-title" className="flex flex-col overflow-hidden">
        <CardHeader>
          <CardTitle id="interviews-title">Interviews</CardTitle>
        </CardHeader>
        {children}
      </section>
    </Card>
  );
}
