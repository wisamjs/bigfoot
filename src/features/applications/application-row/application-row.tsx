"use client";

import { TextSkeleton } from "@/components/ui";
import { ApplicationNext, ApplicationNextLine, ApplicationProgress, ApplicationTableRow, type NextRow } from "@/components/shared";
import { applicationHref } from "@/lib/routes";
import { useToday } from "@/hooks/use-today";
import {
  byInterviewOrder,
  calendarDaysBetween,
  locationText,
  parseDay,
  upcomingInterviews,
  type Application,
  type ApplicationGroup,
} from "@/lib/applications";

type Group = Pick<ApplicationGroup, "id" | "label">;

/**
 * One application in the applications table (ApplicationTableRow), answering "what's next here?":
 * company and role, progress (its group as a coloured pill and its InterviewStrip, "2 of 4"), Next
 * (the soonest upcoming interview and when, nothing while Waiting, or its outcome once Done) and
 * location. A `link` row opens its application page and ends in a chevron saying so; a `picture`
 * (the landing page's decorative list) holds no control. A `marked` row, the application just added
 * (BIG-283), has a soft brand fill and ring until the job seeker leaves the list.
 */
export function ApplicationRow({
  job,
  group,
  row = "plain",
  marked = false,
}: {
  job: Application;
  group: Group;
  row?: NextRow;
  marked?: boolean;
}) {
  const next = nextProps(job, row);
  return (
    <ApplicationTableRow
      company={job.company}
      title={job.title}
      sample={job.is_sample}
      progress={<Progress job={job} group={group} />}
      phoneProgress={<Progress job={job} group={group} inline />}
      next={<ApplicationNext {...next} />}
      phoneNext={<ApplicationNextLine {...next} />}
      list={{ id: job.id, location: locationText(job), href: row === "link" ? applicationHref(job.id) : undefined, marked }}
    />
  );
}

/**
 * The row's progress: its group as a coloured pill and its InterviewStrip. Beside the pill on a
 * phone (`inline`), under it in the progress column.
 */
function Progress({ job, group, inline = false }: { job: Application; group: Group; inline?: boolean }) {
  return (
    <ApplicationProgress
      group={group.id}
      label={group.id === "waiting" ? <WaitingFor job={job} /> : group.label}
      // In Round order, whatever order the list arrived in, so the next one is the first not completed.
      interviews={job.interviews.toSorted(byInterviewOrder)}
      status={job.status}
      inline={inline}
    />
  );
}

/** "Waiting · 13 days": the days since Waiting since, which hold their place until hydration, which can't know the viewer's day. */
function WaitingFor({ job }: { job: Application }) {
  const today = useToday();
  if (!job.waiting_since) return <>Waiting</>;
  if (!today) {
    return (
      <>
        Waiting · <TextSkeleton className="w-14" />
      </>
    );
  }
  const days = calendarDaysBetween(parseDay(job.waiting_since), today);
  return (
    <>
      Waiting · {days} {days === 1 ? "day" : "days"}
    </>
  );
}

/** Next for this row: the outcome of a Done application other than an Offer, or the interviews ahead. */
function nextProps(job: Application, row: NextRow) {
  return { upcoming: upcomingInterviews(job), outcome: job.outcome === "offer" ? null : job.outcome, row };
}
