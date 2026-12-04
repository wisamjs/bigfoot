"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { DaysFromToday } from "@/features/applications/application-when/application-when";
import { InterviewRow } from "@/features/applications/interview-row/interview-row";
import { addInterviewHref } from "@/lib/routes";
import { EmptyState, InterviewDay, InterviewDays, InterviewGroup, PonderingCalendarBigfoot, type DateTileTone } from "@/components/shared";
import { useToday } from "@/hooks/use-today";
import { CANCELLED, isClosed, type Application, type Interview } from "@/lib/applications";
import { dayKey, daysInOrder } from "@/lib/calendar";
import { Button, Card } from "@/components/ui";

/** Leaves out the next interview, which has its own card above. */
export function InterviewList({
  app,
  later,
  completed,
  cancelled,
}: {
  app: Application;
  later: Interview[];
  completed: Interview[];
  cancelled: Interview[];
}) {
  const empty = app.interviews.length === 0;

  return (
    <Card asChild>
      <section aria-labelledby="interviews-title" className="flex flex-col px-5 py-6 sm:px-8 sm:py-7">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h2 id="interviews-title" className="m-0 type-section text-heading">
            Interviews
          </h2>
          {!empty && (
            <Button asChild variant="secondary">
              <Link href={addInterviewHref(app.id)}>
                <Plus className="size-4" aria-hidden />
                Add interview
              </Link>
            </Button>
          )}
        </div>
        {empty ? (
          <NoInterviews app={app} />
        ) : (
          <div className="mt-6 flex flex-col">
            {later.length === 0 && completed.length === 0 && cancelled.length === 0 && (
              <p className="m-0 mt-4 text-sm text-body">Nothing else booked yet.</p>
            )}
            <Group id="interviews-later" title="Later" interviews={later} applicationId={app.id} />
            <Group id="interviews-completed" title="Completed" interviews={completed} applicationId={app.id} />
            <CancelledGroup interviews={cancelled} applicationId={app.id} />
          </div>
        )}
      </section>
    </Card>
  );
}

/**
 * Later or Completed: its interviews by day, in the order given (soonest first, or newest first for
 * Completed). Today's day is blue, a completed day muted, and the Unscheduled ones share a TBD day
 * at the end.
 */
function Group({ id, title, interviews, applicationId }: { id: string; title: string; interviews: Interview[]; applicationId: string }) {
  const today = useToday();
  if (interviews.length === 0) return null;
  const unscheduled = interviews.filter((interview) => interview.at === null);
  const days = datedDays(interviews, today);
  return (
    <InterviewGroup id={id} title={title} padded>
      <InterviewDays padded aria-labelledby={id}>
        {days.map((day) => {
          const tone = dayTone(day.key, day.items, today);
          return (
            <InterviewDay key={day.key} at={day.at} tone={tone}>
              {day.items.map((interview) => (
                <InterviewRow key={interview.id} applicationId={applicationId} interview={interview} today={tone === "today"} />
              ))}
            </InterviewDay>
          );
        })}
        {unscheduled.length > 0 && (
          <InterviewDay at={null}>
            {unscheduled.map((interview) => (
              <InterviewRow key={interview.id} applicationId={applicationId} interview={interview} />
            ))}
          </InterviewDay>
        )}
      </InterviewDays>
    </InterviewGroup>
  );
}

/**
 * The Cancelled interviews, in Round order: each dated one on its own day's muted, dashed tile, and
 * the undated ones together under a dash.
 */
function CancelledGroup({ interviews, applicationId }: { interviews: Interview[]; applicationId: string }) {
  const today = useToday();
  if (interviews.length === 0) return null;
  const undated = interviews.filter((interview) => interview.at === null);
  return (
    <InterviewGroup id="interviews-cancelled" title={CANCELLED} padded>
      <InterviewDays padded aria-labelledby="interviews-cancelled">
        {datedDays(interviews, today).map((day) => (
          <InterviewDay key={day.key} at={day.at} cancelled>
            {day.items.map((interview) => (
              <InterviewRow key={interview.id} applicationId={applicationId} interview={interview} />
            ))}
          </InterviewDay>
        ))}
        {undated.length > 0 && (
          <InterviewDay at={null} cancelled>
            {undated.map((interview) => (
              <InterviewRow key={interview.id} applicationId={applicationId} interview={interview} />
            ))}
          </InterviewDay>
        )}
      </InterviewDays>
    </InterviewGroup>
  );
}

type DatedInterview = Interview & { at: string };

/**
 * The dated interviews by day. Days are the viewer's own, which the server can't know, so until the
 * browser has `today` each interview is a day of its own, its tile a skeleton.
 */
function datedDays(interviews: Interview[], today: Date | null): { key: string; at: string; items: DatedInterview[] }[] {
  const dated = interviews.filter((interview): interview is DatedInterview => interview.at !== null);
  const days = today === null ? dated.map((interview) => ({ key: interview.id, items: [interview] })) : daysInOrder(dated, (i) => i.at);
  return days.map((day) => ({ ...day, at: day.items[0].at }));
}

/** A day's tile: blue today, muted once its interviews are completed, outlined while ahead. */
function dayTone(key: string, items: DatedInterview[], today: Date | null): DateTileTone {
  if (today !== null && key === dayKey(today)) return "today";
  return items.every((interview) => interview.completed) ? "muted" : "outline";
}

/** No interviews yet: Bigfoot, how long since applying, what adding one does, and Add interview. */
function NoInterviews({ app }: { app: Application }) {
  return (
    <EmptyState
      illustration={<PonderingCalendarBigfoot className="h-auto w-85 max-w-full" />}
      heading="No interviews yet"
      level={3}
      action={
        <Button asChild size="lg">
          <Link href={addInterviewHref(app.id)}>
            <Plus className="size-4" aria-hidden />
            Add interview
          </Link>
        </Button>
      }
    >
      <Applied on={app.applied_on} />{" "}
      {isClosed(app)
        ? "You can still add one to keep a record of how it went."
        : "When an interview gets booked, add it here and this moves to Interview scheduled."}
    </EmptyState>
  );
}

/** How long ago the job seeker applied. */
function Applied({ on }: { on: string }): ReactNode {
  return (
    <>
      You applied <DaysFromToday date={on} />.
    </>
  );
}
