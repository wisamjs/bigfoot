import { InterviewEditor } from "@/features/applications/interview-editor/interview-editor";
import { applicationHref } from "@/lib/routes";
import { UnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";
import { QuestionSignBigfoot } from "@/components/shared";
import { ApplicationsBreadcrumb, FormPage, TitleBlock } from "@/features/shell";
import type { Application, Interview, PrepLookBack, PrepTakeaway } from "@/lib/applications";
import type { CurrentUser } from "@/lib/current-user";
import type { CategoryRecord } from "@/lib/repeated-questions";

// An interview's page (/applications/[id]/interviews/[interviewId]), its loading state and its
// not-found page. The routes load the data and work out the look back, where its takeaway shows,
// and its category's record; the Pages/Interview stories pass fixed ones.

export const INTERVIEW_NOT_FOUND_TITLE = "Interview not found";

/**
 * `lookBack`, `showsOn`, and `record` are worked out from every application, so only what shows reaches the
 * browser. `editDetails` opens Edit details at once, for the application page's Add the date.
 */
export function InterviewPage({
  user,
  app,
  interview,
  lookBack,
  showsOn,
  record = null,
  editDetails = false,
}: {
  user: CurrentUser;
  app: Application;
  interview: Interview;
  lookBack: PrepLookBack | undefined;
  showsOn: PrepTakeaway[];
  record?: CategoryRecord | null;
  editDetails?: boolean;
}) {
  return (
    <FormPage
      wide
      user={user}
      current="/applications"
      title={app.company}
      back={<ApplicationsBreadcrumb href={applicationHref(app.id)}>{app.company}</ApplicationsBreadcrumb>}
      guard={UnsavedChanges}
    >
      <InterviewEditor app={app} interview={interview} lookBack={lookBack} showsOn={showsOn} record={record} editDetails={editDetails} />
    </FormPage>
  );
}

export function InterviewPageSkeleton() {
  return <FormPage current="/applications" title="Interview" />;
}

/**
 * Without a `user` it is the loading state. Bigfoot is out of the flow, so nothing moves, and clipped
 * at the card's top edge, so the card draws over his feet.
 */
export function InterviewNotFoundPage({ user }: { user?: CurrentUser }) {
  return (
    <FormPage
      user={user}
      current="/applications"
      title={INTERVIEW_NOT_FOUND_TITLE}
      heading={<TitleBlock title={INTERVIEW_NOT_FOUND_TITLE} className="max-sm:pr-26" />}
    >
      {user && (
        <div className="relative">
          {/* The card's border and padding are 25px: the box ends 8px below the card's top edge, and those 8px are clipped. */}
          <QuestionSignBigfoot className="pointer-events-none absolute -right-1 bottom-[calc(100%+17px)] h-auto w-20 [clip-path:inset(0_0_8px_0)] sm:w-34" />
          <p className="m-0 type-body text-body">
            This interview doesn’t exist or has been deleted. Go back to Home to find your interviews.
          </p>
        </div>
      )}
    </FormPage>
  );
}
