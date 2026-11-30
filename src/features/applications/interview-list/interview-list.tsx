"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { DaysFromToday } from "@/features/applications/application-when/application-when";
import { InterviewRow } from "@/features/applications/interview-row/interview-row";
import { addInterviewHref } from "@/lib/routes";
import { PonderingCalendarBigfoot } from "@/components/shared";
import { DIDNT_HAPPEN, isDone, type Application, type Interview } from "@/lib/applications";
import { Button, Card } from "@/components/ui";

const ADD_INTERVIEW_ID = "add-interview";

/**
 * The application page's interviews card (BIG-174): Add interview, then the interviews still ahead
 * after the next one (Later; the next one has its own card above), the completed ones, newest
 * first (Completed), and a Done application's Abandoned ones (Didn't happen, BIG-222). Each row
 * opens its interview page. With no interviews, Bigfoot and a first Add interview instead.
 */
export function InterviewList({
  app,
  later,
  completed,
  abandoned,
  justAdded = false,
}: {
  app: Application;
  later: Interview[];
  completed: Interview[];
  abandoned: Interview[];
  justAdded?: boolean;
}) {
  const [announcement, setAnnouncement] = useState("");
  const empty = app.interviews.length === 0;

  // Straight after adding the application, the page asks for its first interview: focus lands on
  // Add interview, and the "added" search param goes so a refresh or a shared link doesn't repeat it.
  useEffect(() => {
    if (!justAdded) return;
    window.history.replaceState(null, "", window.location.pathname);
    // After mount, so the live region exists before its text changes and is announced.
    const frame = requestAnimationFrame(() => {
      document.getElementById(ADD_INTERVIEW_ID)?.focus();
      setAnnouncement(`${app.company} added`);
    });
    return () => cancelAnimationFrame(frame);
  }, [justAdded, app.company]);

  return (
    <Card asChild>
      <section aria-labelledby="interviews-title" className="flex min-w-0 flex-col px-5 py-6 sm:px-8 sm:py-7">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h2 id="interviews-title" className="m-0 type-section text-heading">
            Interviews
          </h2>
          {!empty && (
            <Button asChild variant="secondary">
              <Link id={ADD_INTERVIEW_ID} href={addInterviewHref(app.id)}>
                <Plus className="size-4" aria-hidden />
                Add interview
              </Link>
            </Button>
          )}
        </div>
        {justAdded && <p className="m-0 mt-3 text-sm text-body">Added. Got an interview lined up? Add it here.</p>}
        {empty ? (
          <NoInterviews app={app} />
        ) : (
          <div className="mt-6 flex flex-col">
            {later.length === 0 && completed.length === 0 && abandoned.length === 0 && (
              <p className="m-0 mt-4 text-sm text-body">Nothing else booked yet.</p>
            )}
            <Group id="interviews-later" title="Later" interviews={later} applicationId={app.id} />
            <Group id="interviews-completed" title="Completed" interviews={completed} applicationId={app.id} />
            <Group id="interviews-abandoned" title={DIDNT_HAPPEN} interviews={abandoned} applicationId={app.id} abandoned />
          </div>
        )}
        <output className="sr-only">{announcement}</output>
      </section>
    </Card>
  );
}

function Group({
  id,
  title,
  interviews,
  applicationId,
  abandoned = false,
}: {
  id: string;
  title: string;
  interviews: Interview[];
  applicationId: string;
  abandoned?: boolean;
}) {
  if (interviews.length === 0) return null;
  return (
    <div className="mt-5 border-t border-line pt-5 first:mt-0 first:border-t-0 first:pt-0">
      <h3 id={id} className="m-0 type-eyebrow text-body">
        {title}
      </h3>
      <ul aria-labelledby={id} className="m-0 mt-2 list-none p-0">
        {interviews.map((interview) => (
          <InterviewRow key={interview.id} applicationId={applicationId} interview={interview} abandoned={abandoned} />
        ))}
      </ul>
    </div>
  );
}

/** No interviews yet: Bigfoot, how long since applying, what adding one does, and Add interview. */
function NoInterviews({ app }: { app: Application }) {
  return (
    <div className="flex flex-col items-center gap-4 pt-6 pb-4 text-center">
      <PonderingCalendarBigfoot className="h-auto w-85 max-w-full" />
      <div className="flex max-w-prose flex-col gap-2">
        <h3 className="m-0 type-card-title text-heading">No interviews yet</h3>
        <p className="m-0 type-body text-body">
          <Applied on={app.applied_on} />{" "}
          {isDone(app)
            ? "You can still add one to keep a record of how it went."
            : "When an interview gets booked, add it here and this moves to Interview scheduled."}
        </p>
      </div>
      <Button asChild size="lg">
        <Link id={ADD_INTERVIEW_ID} href={addInterviewHref(app.id)}>
          <Plus className="size-4" aria-hidden />
          Add interview
        </Link>
      </Button>
    </div>
  );
}

/** "You applied 5 days ago." */
function Applied({ on }: { on: string }): ReactNode {
  return (
    <>
      You applied <DaysFromToday date={on} />.
    </>
  );
}
