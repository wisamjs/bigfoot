"use client";

import { usePrefetchRoutes } from "@/hooks/use-prefetch-routes";
import { useAppHref } from "@/components/shared";
import { ApplicationHeader, PostingHeader } from "@/features/applications/application-header/application-header";
import { DetailsCard } from "@/features/applications/details-form/details-form";
import { InterviewList } from "@/features/applications/interview-list/interview-list";
import { InterviewProgress } from "@/features/applications/interview-progress/interview-progress";
import { NextInterviewCard } from "@/features/applications/next-interview-card/next-interview-card";
import { OutcomeCard } from "@/features/applications/outcome-card/outcome-card";
import { RememberViewed } from "@/features/applications/recently-viewed/recently-viewed";
import { ThisProcessCard } from "@/features/applications/this-process/this-process";
import { interviewSections, isClosed, type Application, type Posting, type PrepLookBack } from "@/lib/applications";
import type { ThisProcess, UsualWait } from "@/lib/reports";
import { prefetchHrefs } from "@/lib/routes";

/**
 * Leaving with a detail typed but not saved asks first: the page puts this inside UnsavedChanges.
 * The page works `lookBack`, `usual` (past which an Applied application is Ghosted), and `process`
 * (null for no This process card) out from every application.
 */
export function ApplicationEditor({
  app,
  lookBack,
  usual,
  process,
}: {
  app: Application;
  lookBack?: PrepLookBack;
  usual: UsualWait;
  process: ThisProcess | null;
}) {
  const { next, later, completed, cancelled } = interviewSections(app);
  // Every interview page, latest first, so the first click into one shows it at once.
  const appHref = useAppHref();
  usePrefetchRoutes(prefetchHrefs(app).map(appHref));
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <RememberViewed id={app.id} />
      <ApplicationHeader app={app} usual={usual} />
      <InterviewProgress app={app} />
      {process && <ThisProcessCard app={app} process={process} usual={usual} />}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {next && <NextInterviewCard app={app} interview={next} lookBack={lookBack} />}
          {isClosed(app) && <OutcomeCard app={app} />}
          <InterviewList app={app} later={later} completed={completed} cancelled={cancelled} />
        </div>
        <DetailsCard app={app} />
      </div>
    </div>
  );
}

/** A posting's page: an application's without interviews, until Mark applied turns it into one. */
export function PostingEditor({ posting }: { posting: Posting }) {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PostingHeader posting={posting} />
      <div className="max-w-2xl">
        <DetailsCard app={posting} />
      </div>
    </div>
  );
}
