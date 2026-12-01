import type { ReactNode } from "react";
import { Container } from "@/components/ui";
import { ApplicationEditor, PostingEditor } from "@/features/applications/application-editor/application-editor";
import { ApplicationNotFound, PostingNotFound } from "@/features/applications/application-not-found/application-not-found";
import { DeletedNotice } from "@/features/applications/deleted-notice/deleted-notice";
import { UnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";
import { AppFooter, AppHeader, ApplicationsBackLink, FormPage, PostingsBackLink } from "@/features/shell";
import type { Application, Posting, PrepLookBack } from "@/lib/applications";
import type { CurrentUser } from "@/lib/current-user";
import { POSTINGS_HREF } from "@/lib/routes";

// An application's page (/applications/[id]) and a posting's (/postings/[id], BIG-305), each with its
// loading state and its not-found page. The routes
// load the data and work out the next up card's look back; the Pages/Application stories pass
// fixed ones (BIG-203).

/**
 * The application page. `lookBack` is the
 * next interview's takeaways and They asked last time, worked out from every application so only
 * what shows reaches the browser.
 */
export function ApplicationPage({ user, app, lookBack }: { user: CurrentUser; app: Application; lookBack: PrepLookBack | undefined }) {
  return (
    <FormPage
      header={<AppHeader user={user} current="/applications" />}
      title={app.company}
      back={<ApplicationsBackLink />}
      notice={<DeletedNotice />}
      guard={UnsavedChanges}
      wide
    >
      <ApplicationEditor app={app} lookBack={lookBack} />
    </FormPage>
  );
}

/** A posting's page (/postings/[id], BIG-305), under "← Postings". Once applied to, its address opens the application's page. */
export function PostingPage({ user, posting }: { user: CurrentUser; posting: Posting }) {
  return (
    <FormPage
      header={<AppHeader user={user} current={POSTINGS_HREF} />}
      title={posting.company}
      back={<PostingsBackLink />}
      guard={UnsavedChanges}
      wide
    >
      <PostingEditor posting={posting} />
    </FormPage>
  );
}

export function PostingPageSkeleton() {
  return <FormPage header={<AppHeader current={POSTINGS_HREF} />} title="Posting" back={<PostingsBackLink />} wide />;
}

export function ApplicationPageSkeleton() {
  return <FormPage header={<AppHeader current="/applications" />} title="Application" back={<ApplicationsBackLink />} wide />;
}

/**
 * Shown for a deleted application, a malformed id and another job seeker's application alike, with
 * links to the job seeker's `applications`; without a `user` it is the loading state.
 */
export function ApplicationNotFoundPage({
  user,
  applications,
}: {
  user?: CurrentUser;
  applications: { id: string; company: string; title: string }[];
}) {
  return (
    <NotFoundLayout header={<AppHeader user={user} current="/applications" />}>
      <ApplicationNotFound applications={applications} />
    </NotFoundLayout>
  );
}

/**
 * Shown for a deleted posting, a malformed id and another job seeker's posting alike (BIG-305); without
 * a `user` it is the loading state.
 */
export function PostingNotFoundPage({ user }: { user?: CurrentUser }) {
  return (
    <NotFoundLayout header={<AppHeader user={user} current={POSTINGS_HREF} />}>
      <PostingNotFound />
    </NotFoundLayout>
  );
}

function NotFoundLayout({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <>
      {header}
      <main id="main" className="py-12">
        <Container>{children}</Container>
      </main>
      <AppFooter />
    </>
  );
}
