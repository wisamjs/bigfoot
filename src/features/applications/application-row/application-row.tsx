"use client";

import { TextSkeleton } from "@/components/ui";
import { ApplicationNext, ApplicationNextLine, ApplicationProgress, ApplicationTableRow, type NextRow } from "@/components/shared";
import { CloseAsNoResponse } from "@/features/applications/close-as-no-response/close-as-no-response";
import { applicationHref } from "@/lib/routes";
import { useToday } from "@/hooks/use-today";
import {
  byInterviewOrder,
  calendarDaysBetween,
  isClosed,
  locationText,
  parseDay,
  PROGRESS_LABELS,
  upcomingInterviews,
  waitLabel,
  type Application,
  type ApplicationGroup,
  type WaitGroup,
} from "@/lib/applications";

type Group = Pick<ApplicationGroup, "id" | "label">;

/**
 * A `picture` row (the landing page's decorative list) holds no control. A `marked` row, the
 * application just added, keeps its brand fill until the job seeker leaves the list.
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
  // A Ghosted row's Next is the way to close it; a picture holds no control.
  const ghosted = group.id === "ghosted" && row !== "picture";
  return (
    <ApplicationTableRow
      company={job.company}
      title={job.title}
      sample={job.is_sample}
      progress={<Progress job={job} group={group} />}
      phoneProgress={<Progress job={job} group={group} inline />}
      next={<ApplicationNext {...next} empty={ghosted ? <CloseAsNoResponse app={job} size="sm" className="relative z-10" /> : undefined} />}
      phoneNext={
        <ApplicationNextLine
          {...next}
          empty={ghosted ? <CloseAsNoResponse app={job} className="relative z-10 mt-1 w-full" /> : undefined}
        />
      }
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
      label={isWaitGroup(group.id) ? <WaitFor job={job} group={group.id} /> : group.label}
      // In Round order, whatever order the list arrived in, so the next one is the first not completed.
      interviews={job.interviews.toSorted(byInterviewOrder)}
      status={job.status}
      inline={inline}
    />
  );
}

function isWaitGroup(group: ApplicationGroup["id"]): group is WaitGroup {
  return group === "waiting" || group === "applied" || group === "ghosted";
}

/**
 * The Applied, Ghosted, or Waiting label with its days, which hold their place until hydration: the
 * server can't know the viewer's day. Ghosted counts from applying, as Ghosted is worked out from it.
 */
function WaitFor({ job, group }: { job: Application; group: WaitGroup }) {
  const today = useToday();
  const since = group === "ghosted" ? job.applied_on : job.waiting_since;
  if (!since) return <>{PROGRESS_LABELS[group]}</>;
  if (!today) {
    return (
      <>
        {PROGRESS_LABELS[group]} · <TextSkeleton className="w-14" />
      </>
    );
  }
  return <>{waitLabel(group, calendarDaysBetween(parseDay(since), today))}</>;
}

/** Next for this row: how a Closed application other than an Offer ended (its cause, or No offer), or the interviews ahead. */
function nextProps(job: Application, row: NextRow) {
  return { upcoming: upcomingInterviews(job), closed: isClosed(job) && job.outcome !== "offer" ? job : null, row };
}
