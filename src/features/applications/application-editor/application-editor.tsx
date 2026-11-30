"use client";

import { ApplicationHeader, PostingHeader } from "@/features/applications/application-header/application-header";
import { DetailsCard } from "@/features/applications/details-form/details-form";
import { InterviewList } from "@/features/applications/interview-list/interview-list";
import { InterviewProgress } from "@/features/applications/interview-progress/interview-progress";
import { NextInterviewCard } from "@/features/applications/next-interview-card/next-interview-card";
import { OutcomeCard } from "@/features/applications/outcome-card/outcome-card";
import { RememberViewed } from "@/features/applications/recently-viewed/recently-viewed";
import { interviewSections, isDone, type Application, type Posting, type PrepLookBack } from "@/lib/applications";

/**
 * The application page under its "← Home" link (BIG-174): the heading (company, role,
 * progress, Mark done… and ⋯ with Delete application), the interviews as a strip, then the next
 * interview's card, a Done application's outcome card and the interviews card beside the Details card on wide screens, Details last
 * on narrow ones. Each interview opens its interview page, where it is edited.
 * Leaving with a detail typed but not saved asks first: the page puts this inside UnsavedChanges.
 * `lookBack` is what the next interview's prep looks back at, worked out by the page from every
 * application (BIG-181).
 */
export function ApplicationEditor({ app, lookBack }: { app: Application; lookBack?: PrepLookBack }) {
  const { next, later, completed, abandoned } = interviewSections(app);
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <RememberViewed id={app.id} />
      <ApplicationHeader app={app} />
      <InterviewProgress app={app} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {next && <NextInterviewCard app={app} interview={next} lookBack={lookBack} />}
          {isDone(app) && <OutcomeCard app={app} />}
          <InterviewList app={app} later={later} completed={completed} abandoned={abandoned} />
        </div>
        <DetailsCard app={app} />
      </div>
    </div>
  );
}

/**
 * A posting's page (BIG-304): its heading ("Saved · Nov 29", Mark applied, and ⋯ with Delete posting)
 * over its Details card, which has no applied date. It has no interviews, so no strip, next up card,
 * or interviews card; Mark applied turns it into the page above.
 */
export function PostingEditor({ posting }: { posting: Posting }) {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <RememberViewed id={posting.id} />
      <PostingHeader posting={posting} />
      <div className="max-w-2xl">
        <DetailsCard app={posting} />
      </div>
    </div>
  );
}
