"use client";

import Link from "next/link";
import { useIsClient } from "@/hooks/use-is-client";
import { DaysFromToday } from "@/features/applications/application-when/application-when";
import { interviewHref } from "@/lib/routes";
import { interviewMark } from "@/components/shared";
import { CANCELLED, nextInterview, roundNumber, type Application, type Status, type Interview } from "@/lib/applications";
import { DATE_TBD, shortDay } from "@/lib/format";
import { Button, TextSkeleton } from "@/components/ui";

/**
 * By date, with Unscheduled interviews last, as they have no date. On an interview page, `current`
 * is that interview's id, and its segment is outlined.
 */
export function InterviewProgress({ app, current }: { app: Application; current?: string }) {
  const next = nextInterview(app);
  const completed = app.interviews.filter((interview) => interview.completed).length;
  if (app.interviews.length === 0) return null;
  const position = app.interviews.findIndex((interview) => interview.id === current);
  const following = position >= 0 ? app.interviews[position + 1] : undefined;
  return (
    <div>
      <ol
        aria-label="Interviews by date"
        className="m-0 grid list-none auto-cols-fr grid-flow-col gap-2 p-0 sm:grid-flow-row sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] sm:gap-3"
      >
        {app.interviews.map((interview) => (
          <Segment
            key={interview.id}
            applicationId={app.id}
            interview={interview}
            round={roundNumber(app, interview)}
            status={app.status}
            next={interview.id === next?.id}
            current={interview.id === current}
          />
        ))}
      </ol>
      <p className="m-0 mt-2 flex items-center justify-between gap-3 text-sm text-body sm:hidden">
        {position >= 0 ? (
          <>
            <span>
              Round {roundNumber(app, app.interviews[position])} of {app.interviews.length}
              {standing(app.interviews[position]) && <> · {standing(app.interviews[position])}</>}
            </span>
            {following && (
              <Button asChild variant="link" className="pointer-fine:min-h-6">
                <Link href={interviewHref(app.id, following.id)}>
                  <span className="sr-only">Next: </span>R{roundNumber(app, following)} · {following.title} →
                </Link>
              </Button>
            )}
          </>
        ) : (
          <span>
            {completed} of {app.interviews.length} interviews completed
          </span>
        )}
      </p>
    </div>
  );
}

function Segment({
  applicationId,
  interview,
  round,
  status,
  next,
  current,
}: {
  applicationId: string;
  interview: Interview;
  /** Its round number, shown as "R3" before the title. */
  round: number;
  status: Status;
  next: boolean;
  current: boolean;
}) {
  const bar = interviewMark(interview, status, next);
  const title = interview.title;
  return (
    <li className="min-w-0">
      {/* A phone's thin bar gets a touch target of 44px from the link's own padding; the outline of the current interview is drawn on the inner box, close around the segment. */}
      <Link
        href={interviewHref(applicationId, interview.id)}
        aria-current={current ? "page" : undefined}
        className="-my-4.75 block rounded-control py-4.75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:my-0 sm:py-0"
      >
        <span className={`-m-1.5 block rounded-control p-1.5 ${current ? "ring-2 ring-brand" : ""}`}>
          <span aria-hidden className={`block h-1.5 rounded-full ${bar}`} />
          {/* On a phone the bar shows alone, and these lines are left for screen readers. */}
          <span className="block max-sm:sr-only">
            <span className={`mt-2.5 block text-xs ${current ? "font-bold text-heading" : "text-body"}`}>
              <span aria-hidden className="font-bold text-heading">
                R{round}
              </span>
              <span className="sr-only">Round {round}</span>
              {" · "}
              <SegmentWhen interview={interview} current={current} />
            </span>
            <span className={`mt-1 block text-base sm:truncate ${current ? "font-bold text-heading" : "font-semibold text-body"}`}>
              {title}
            </span>
          </span>
        </span>
      </Link>
    </li>
  );
}

/** What the phone's line adds after the round: Cancelled, or Date TBD for an Unscheduled interview. */
function standing(interview: Interview): string | null {
  if (interview.cancelled) return CANCELLED;
  return interview.at === null ? DATE_TBD : null;
}

/** A segment's date and where it stands, or on an interview's own page, that it's this one. */
function SegmentWhen({ interview, current }: { interview: Interview; current: boolean }) {
  const isClient = useIsClient();
  if (interview.at === null) {
    const noDate = interview.cancelled ? CANCELLED : DATE_TBD;
    return <>{current ? `This interview · ${noDate}` : noDate}</>;
  }
  if (!isClient) return <TextSkeleton className="w-28" />;
  const day = shortDay(new Date(interview.at));
  if (current) return <>This interview · {interview.cancelled ? `${day} · ${CANCELLED}` : day}</>;
  if (interview.cancelled)
    return (
      <>
        {day} · {CANCELLED}
      </>
    );
  if (interview.completed) return <>{day} · Completed</>;
  return (
    <>
      {day} · <DaysFromToday date={interview.at} capitalize />
    </>
  );
}
