"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { TableCell, TableRow, TextSkeleton } from "@/components/ui";
import { ApplicationNext, ApplicationNextLine, ApplicationProgress, type NextRow } from "@/components/shared";
import { applicationHref } from "@/lib/routes";
import { SampleBadge } from "@/features/applications/sample-badge/sample-badge";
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

/**
 * On a phone, each row stacks everything in its first cell (BIG-195), so progress and Next have no
 * column; location gives way on a narrow screen until md.
 */
export const locationCellClasses = "hidden md:table-cell";
export const progressCellClasses = "hidden sm:table-cell";
export const nextCellClasses = "hidden sm:table-cell";

type Group = Pick<ApplicationGroup, "id" | "label">;

/** The just-added application's row: a soft brand fill inside a brand-tinted ring. */
/** The look of the row just added (BIG-283), here and in the Shortlist card (BIG-286). */
export const MARKED_ROW_CLASSES = "bg-brand-softer ring-2 ring-line-brand-subtle ring-inset";

/**
 * One application in the applications table, answering "what's next here?": company and role,
 * progress (its group as a coloured pill and its InterviewStrip, "2 of 4"), Next (the soonest upcoming
 * interview and when, nothing while Waiting, or its outcome once Done) and location. On a
 * phone the row stacks: company, "role · Location", progress, then Next on one line (BIG-195). The
 * company is the row's heaviest text, and the next interview's title is lighter (BIG-259). A `link`
 * row opens its application page and ends in a chevron saying so; a `picture` (the landing page's
 * decorative list) holds no control. A `marked` row, the application just added (BIG-283), has a
 * soft brand fill and ring until the job seeker leaves the list.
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
  const location = locationText(job);
  const linked = row === "link";
  return (
    <TableRow
      data-application-id={job.id}
      // relative: the company link's ::after covers the whole row.
      className={`group relative ${linked ? "cursor-pointer transition-colors hover:bg-card-strong" : ""} ${marked ? MARKED_ROW_CLASSES : ""}`}
    >
      <TableCell>
        <p className="m-0 text-sm leading-5 font-semibold text-heading">{linked ? <RowLink job={job} /> : job.company}</p>
        <div className="flex flex-wrap items-center gap-2">
          <p className="m-0 text-xs leading-4 text-body">
            {job.title}
            {location && <span className="sm:hidden"> · {location}</span>}
          </p>
          {job.is_sample && <SampleBadge />}
        </div>
        <div className="mt-2 flex flex-col gap-1.5 sm:hidden">
          <Progress job={job} group={group} inline />
          <ApplicationNextLine {...nextProps(job, row)} />
        </div>
      </TableCell>
      <TableCell className={progressCellClasses}>
        <Progress job={job} group={group} />
      </TableCell>
      <TableCell className={nextCellClasses}>
        <ApplicationNext {...nextProps(job, row)} />
      </TableCell>
      <TableCell className={`${locationCellClasses} text-sm text-heading`}>
        {location ?? <span className="text-body-subtle">—</span>}
      </TableCell>
      <TableCell className="w-px pl-0 text-right sm:pl-0">
        {linked && (
          <ChevronRight
            aria-hidden
            className="size-4 text-body-subtle transition group-focus-within:text-heading group-hover:translate-x-0.5 group-hover:text-heading"
          />
        )}
      </TableCell>
    </TableRow>
  );
}

/** Stretched link: its ::after covers the row, so the whole row opens the application. */
function RowLink({ job }: { job: Application }) {
  return (
    <Link
      href={applicationHref(job.id)}
      // The application page depends on the URL, so only a link that asks is prefetched (BIG-161).
      prefetch
      className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand"
    >
      <span className="sr-only">Open </span>
      {job.company}
      <span className="sr-only">, {job.title}</span>
    </Link>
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
