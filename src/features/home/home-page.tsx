import type { ReactNode } from "react";
import { AppFooter } from "@/features/shell/app-footer";
import { AppHeader } from "@/features/shell/app-header";
import { AddInterviewLink } from "@/features/applications/add-links";
import { NextInterviewCard } from "@/features/applications/next-interview-card";
import { NoApplications } from "@/features/applications/no-applications";
import { HomeCard } from "@/features/home/home-card";
import { InterviewCalendar, InterviewCalendarSkeleton } from "@/features/home/interview-calendar";
import { Container } from "@/components/ui/container";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { getCalendarInterviews, getUnscheduled, getStats, nextUp, prepTakeaways, type Application } from "@/lib/applications";
import type { CurrentUser } from "@/lib/current-user";

/**
 * Home (/home) for a job seeker's Applications: the route loads them, and
 * the Pages/Home stories pass fixed ones (BIG-203).
 */
export function HomePage({ user, applications }: { user: CurrentUser; applications: Application[] }) {
  return (
    <HomeLayout
      header={<AppHeader user={user} current="/home" />}
      lead={leadCard(applications)}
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
 * What Home opens on beside the Interviews card: with no Applications, a way to add the first one;
 * otherwise the Next up card (BIG-183), or nothing when no Interview is ahead. The Applications
 * themselves are on the Applications page, a header link away (BIG-269). A function, not a
 * component, so the layout can tell when there's no card.
 */
function leadCard(applications: Application[]): ReactNode {
  if (applications.length === 0) {
    return (
      <div className="card border-line-brand-subtle">
        <NoApplications />
      </div>
    );
  }

  const next = nextUp(applications);
  if (!next) return null;
  return (
    <NextInterviewCard
      on="home"
      app={next.application}
      interview={next.interview}
      lookBack={{ takeaways: prepTakeaways(applications, next.application, next.interview), theyAsked: null }}
    />
  );
}

/**
 * Home with skeleton shapes wherever the job seeker's data goes (BIG-73). Text that
 * doesn't wait on data, such as the headings, is real. Whether a Next up card comes isn't known
 * yet, so the Interviews card stands alone, as it does with none.
 */
export function HomePageSkeleton() {
  return (
    <LoadingRegion label="Loading Home…">
      <HomeLayout
        header={<AppHeader current="/home" />}
        lead={null}
        interviews={<InterviewCalendarSkeleton />}
        addInterview={<Skeleton className="size-11 sm:w-40" />}
      />
    </LoadingRegion>
  );
}

/**
 * Home's layout (BIG-173), shared by the page and its skeleton so they can't drift apart: a
 * screen-reader heading, then the lead card beside the Interviews card on wide screens, one above
 * the other on narrow ones. With no lead card, the Interviews card stands alone, centred at a form's
 * width rather than left in a narrow column beside nothing (BIG-269).
 */
function HomeLayout({
  header,
  lead,
  interviews,
  addInterview,
}: {
  header: ReactNode;
  lead: ReactNode;
  interviews: ReactNode;
  addInterview: ReactNode;
}) {
  const card = (
    <HomeCard id="interviews-title" title="Interviews" actions={addInterview}>
      {interviews}
    </HomeCard>
  );

  return (
    <>
      {header}
      <main id="main" className="py-8 sm:pb-16">
        <Container className="flex flex-col gap-6">
          {/* No visible heading or summary line (BIG-262): Home opens on its cards, and the
              header's current pill names it. The heading stays for screen readers. */}
          <h1 className="sr-only">Home</h1>
          {lead ? (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_23.75rem]">
              <div className="min-w-0">{lead}</div>
              {card}
            </div>
          ) : (
            <div className="mx-auto w-full max-w-form">{card}</div>
          )}
        </Container>
      </main>
      <AppFooter />
    </>
  );
}
