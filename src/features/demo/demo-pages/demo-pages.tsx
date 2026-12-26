"use client";

import { redirect } from "next/navigation";
import { use } from "react";
import { useAppHref } from "@/components/shared";
import { AccountPage, AccountPageSkeleton } from "@/features/account";
import {
  ApplicationNotFoundPage,
  ApplicationPage,
  ApplicationPageSkeleton,
  ApplicationsPage,
  ApplicationsPageSkeleton,
  InterviewNotFoundPage,
  InterviewPage,
  InterviewPageSkeleton,
  NewInterviewForm,
  PostingNotFoundPage,
  PostingPage,
  PostingPageSkeleton,
  PostingsPage,
  PostingsPageSkeleton,
} from "@/features/applications";
import { useDemoSnapshot } from "@/features/demo/demo-provider/demo-provider";
import { HomePage, HomePageSkeleton } from "@/features/home";
import { InterviewsPage, InterviewsPageSkeleton } from "@/features/interviews";
import { JourneyPreview, JourneySkeleton, SharedPage, SharedPageSkeleton } from "@/features/journey";
import { ReportsPage, ReportsPageSkeleton } from "@/features/reports";
import { ApplicationsBreadcrumb, FormPage } from "@/features/shell";
import { isOver, nextInterview, prepLookBack, takeawayShowsOn } from "@/lib/applications";
import { DEMO_USER } from "@/lib/demo-data";
import { demoJourney, demoSharedPage, listedLink } from "@/lib/demo-views";
import { APPLICATION_PARAM, applicationHref, EDIT_PARAM, postingHref } from "@/lib/routes";
import { categoryRecord } from "@/lib/repeated-questions";
import { thisProcess, usualWait } from "@/lib/reports";

// The Demo's pages (docs/adr/0015): each signed-in page's own component, given the Demo's data from
// this browser in place of what its route reads from Bigfoot. On the server, and until the browser has
// read local storage, each shows its page's skeleton.

export function DemoHome() {
  const demo = useDemoSnapshot();
  return demo ? <HomePage user={DEMO_USER} applications={demo.view.applications} /> : <HomePageSkeleton />;
}

export function DemoApplications() {
  const demo = useDemoSnapshot();
  return demo ? <ApplicationsPage user={DEMO_USER} applications={demo.view.applications} /> : <ApplicationsPageSkeleton />;
}

export function DemoPostings() {
  const demo = useDemoSnapshot();
  return demo ? <PostingsPage user={DEMO_USER} postings={demo.view.postings} /> : <PostingsPageSkeleton />;
}

export function DemoInterviews() {
  const demo = useDemoSnapshot();
  return demo ? <InterviewsPage user={DEMO_USER} applications={demo.view.applications} /> : <InterviewsPageSkeleton />;
}

export function DemoReports() {
  const demo = useDemoSnapshot();
  return demo ? (
    <ReportsPage user={DEMO_USER} applications={demo.view.applications} postings={demo.view.postings} />
  ) : (
    <ReportsPageSkeleton />
  );
}

/** An application's page, as src/app/applications/[id]/page.tsx lays it out; a posting's id opens the posting. */
export function DemoApplication({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const demo = useDemoSnapshot();
  const appHref = useAppHref();
  if (!demo) return <ApplicationPageSkeleton />;
  const { applications, postings } = demo.view;
  const app = applications.find((a) => a.id === id);
  if (!app) {
    if (postings.some((p) => p.id === id)) redirect(appHref(postingHref(id)));
    return (
      <ApplicationNotFoundPage user={DEMO_USER} applications={applications.map(({ id, company, title }) => ({ id, company, title }))} />
    );
  }
  const next = nextInterview(app);
  return (
    <ApplicationPage
      user={DEMO_USER}
      app={app}
      lookBack={next ? prepLookBack(applications, app, next) : undefined}
      usual={usualWait(applications)}
      process={thisProcess(applications, app)}
    />
  );
}

/** An interview's page, as src/app/applications/[id]/interviews/[interviewId]/page.tsx lays it out. */
export function DemoInterview({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; interviewId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id, interviewId } = use(params);
  const search = use(searchParams);
  const demo = useDemoSnapshot();
  if (!demo) return <InterviewPageSkeleton />;
  const { applications } = demo.view;
  const app = applications.find((a) => a.id === id);
  const interview = app?.interviews.find((i) => i.id === interviewId);
  if (!app || !interview) return <InterviewNotFoundPage user={DEMO_USER} />;
  return (
    <InterviewPage
      user={DEMO_USER}
      app={app}
      interview={interview}
      lookBack={isOver(interview) ? undefined : prepLookBack(applications, app, interview)}
      showsOn={takeawayShowsOn(applications, app, interview)}
      record={categoryRecord(applications, app, interview)}
      editDetails={search[EDIT_PARAM] === "details"}
    />
  );
}

/** A posting's page; once applied to, its id opens the application. */
export function DemoPosting({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const demo = useDemoSnapshot();
  const appHref = useAppHref();
  if (!demo) return <PostingPageSkeleton />;
  const posting = demo.view.postings.find((p) => p.id === id);
  if (posting) return <PostingPage user={DEMO_USER} posting={posting} />;
  if (demo.view.applications.some((a) => a.id === id)) redirect(appHref(applicationHref(id)));
  return <PostingNotFoundPage user={DEMO_USER} />;
}

const ADD_INTERVIEW = "Add interview";

/** The Add interview page, as src/app/interviews/new/page.tsx lays it out. */
export function DemoNewInterview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const chosen = use(searchParams)[APPLICATION_PARAM];
  const demo = useDemoSnapshot();
  if (!demo) return <FormPage current="/home" onAddPage title={ADD_INTERVIEW} />;
  const { applications } = demo.view;
  const application = applications.find((app) => app.id === chosen);
  if (!application) {
    return (
      <FormPage user={DEMO_USER} current="/home" onAddPage title={ADD_INTERVIEW}>
        <NewInterviewForm applications={applications} />
      </FormPage>
    );
  }
  return (
    <FormPage
      user={DEMO_USER}
      current="/home"
      onAddPage
      title={ADD_INTERVIEW}
      subtitle={`${application.company} · ${application.title}`}
      back={<ApplicationsBreadcrumb href={applicationHref(application.id)}>{application.company}</ApplicationsBreadcrumb>}
    >
      <NewInterviewForm application={application} />
    </FormPage>
  );
}

export function DemoAccount({ apiUrl }: { apiUrl: string }) {
  const demo = useDemoSnapshot();
  if (!demo) return <AccountPageSkeleton />;
  const { applications, accessTokens, shareLinks } = demo.view;
  return (
    <AccountPage
      user={DEMO_USER}
      count={applications.length}
      accessTokens={accessTokens}
      shareLinks={shareLinks.map(listedLink)}
      apiUrl={apiUrl}
    />
  );
}

/** Robin's journey, as a viewer of a share link sees it. */
export function DemoJourneyPreview() {
  const demo = useDemoSnapshot();
  return demo ? <JourneyPreview journey={demoJourney(demo.view.applications, null)} sharedBy={DEMO_USER.name} /> : <JourneySkeleton />;
}

/** A Demo share link: the journey once this browser has its passcode, else the passcode page or why it doesn't open. */
export function DemoSharedJourney({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const demo = useDemoSnapshot();
  return demo ? <SharedPage id={id} page={demoSharedPage(demo.data, demo.view, id)} /> : <SharedPageSkeleton />;
}
