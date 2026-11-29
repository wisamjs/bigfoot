"use client";

import { Check, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { buttonClasses } from "@/components/ui/button-classes";
import { EditMark } from "@/components/ui/edit-button";
import { MarkdownView } from "@/components/ui/markdown-view";
import { DaysFromToday, InterviewDayTime } from "@/features/applications/application-when";
import { CategoryBadge } from "@/features/applications/category-badge";
import { DateTile } from "@/features/applications/date-tile";
import { interviewHref } from "@/features/applications/routes";
import { TheyAsked } from "@/features/applications/interview-notes-form";
import { DIDNT_HAPPEN, INTERVIEW_NOTES_LABELS, hasInterviewNotes, paragraphs, questions, type Interview } from "@/lib/applications";
import { DATE_TBD } from "@/lib/format";

/** Notes longer than this fold on a phone, behind Show all notes. */
const FOLD_LENGTH = 140;

/**
 * One Interview in the Application page's Interviews card (BIG-174): a date tile, its title with its
 * category beside it, its day and time. One still ahead says how far off it is, and Add Interview notes while it has none; a
 * still ahead with no date (Unscheduled, BIG-221) has a "TBD" tile and reads "Date TBD"; a
 * Done Application's Abandoned one (`abandoned`, BIG-222) has a dashed grey tile and reads "Didn't
 * happen", with its Interview notes like a completed one's; a
 * completed one is marked Completed and shows its Interview notes in full (BIG-179: How it went, They
 * asked and the takeaway), folded to the first paragraph on a phone behind Show all notes. The title is a link whose area covers the row, so the whole row
 * opens the Interview page, where it is edited; the notes sit above that, so their text can be
 * selected.
 */
export function InterviewRow({
  applicationId,
  interview,
  abandoned = false,
}: {
  applicationId: string;
  interview: Interview;
  abandoned?: boolean;
}) {
  const completed = interview.completed;
  // Over either way: it took place, or never will.
  const over = completed || abandoned;
  return (
    <li className="group relative flex gap-4 border-t border-line py-5 first:border-t-0 first:pt-2">
      <DateTile at={interview.at} tone={completed ? "muted" : "outline"} abandoned={abandoned} />
      <div className="min-w-0 flex-1">
        <p className="m-0 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <Link
            href={interviewHref(applicationId, interview.id)}
            className="text-lg font-bold leading-[1.3] text-heading after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand group-hover:text-fg-brand-strong"
          >
            <span className="sr-only">Open Interview: </span>
            {interview.title}
          </Link>
          <CategoryBadge category={interview.category} />
          {completed && (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-fg-success-strong">
              <Check className="size-4" aria-hidden />
              Completed
            </span>
          )}
        </p>
        <p className="m-0 mt-1 text-sm text-body">
          {abandoned ? (
            <span className="font-medium">{DIDNT_HAPPEN}</span>
          ) : interview.at === null ? (
            <span className="font-medium text-fg-brand">{DATE_TBD}</span>
          ) : (
            <>
              <InterviewDayTime at={interview.at} />
              {!completed && (
                <>
                  {" · "}
                  <DaysFromToday date={interview.at} />
                </>
              )}
            </>
          )}
        </p>
        {over && hasInterviewNotes(interview) && <Notes interview={interview} />}
      </div>
      <RowEnd over={over} hasNotes={hasInterviewNotes(interview)} />
    </li>
  );
}

/**
 * The row's right edge, for the eye: what opening it is for. The link says it all to screen readers.
 * One that is over, completed or Abandoned, shows Edit's look (BIG-240); one still ahead with no
 * notes shows Add Interview notes as the secondary button the Interview page has, on wider screens.
 */
function RowEnd({ over, hasNotes }: { over: boolean; hasNotes: boolean }) {
  if (over) return <EditMark className="shrink-0 self-center" />;
  return (
    <span aria-hidden className="flex shrink-0 items-center self-center">
      {!hasNotes && <span className={`${ADD_NOTES_LOOK} hidden sm:inline-flex`}>Add Interview notes</span>}
      <ChevronRight className={`size-5 text-body ${hasNotes ? "" : "sm:hidden"}`} />
    </span>
  );
}

/** The Interview page's secondary Add Interview notes button, followed by the row's hover. */
const ADD_NOTES_LOOK = `${buttonClasses("secondary")} group-hover:bg-card-strong group-hover:text-heading`;

/**
 * A completed Interview's notes: How it went paragraph by paragraph, They asked as a list, then the
 * takeaway. On a phone, long ones show only the first of these, cut to three lines, and Show all
 * notes; wider screens always show them all.
 */
function Notes({ interview }: { interview: Interview }) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const notes = interview.how_it_went ?? "";
  // Keyed by their text, numbered when one repeats.
  const seen = new Map<string, number>();
  const parts = paragraphs(notes).map((text) => {
    const count = (seen.get(text) ?? 0) + 1;
    seen.set(text, count);
    return { text, key: `${count}:${text}` };
  });
  const asked = questions(interview.what_they_asked);
  const takeaway = interview.takeaway;
  const pieces = parts.length + (asked.length ? 1 : 0) + (takeaway ? 1 : 0);
  const folds = pieces > 1 || notes.length > FOLD_LENGTH;
  const folded = folds && !expanded;
  // On a phone, folded: only the first piece shows, cut to three lines.
  const fold = (index: number) => (folded ? (index === 0 ? "max-sm:line-clamp-3" : "max-sm:hidden") : "");
  return (
    <div className="relative z-10 mt-3 flex flex-col items-start gap-3">
      <div id={id} className="flex min-w-0 flex-col gap-3 text-base leading-[1.6] text-heading">
        {parts.map((part, index) => (
          <MarkdownView key={part.key} markdown={part.text} headingLevel={4} className={fold(index)} />
        ))}
        {asked.length > 0 && <TheyAsked questions={asked} className={`break-words ${fold(parts.length)}`} />}
        {takeaway && (
          <p className={`m-0 break-words ${fold(pieces - 1)}`}>
            <span className="font-bold">{INTERVIEW_NOTES_LABELS.takeaway}: </span>
            {takeaway}
          </p>
        )}
      </div>
      {folds && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded(!expanded)}
          className="touch-target rounded-control text-sm font-medium text-fg-brand hover:text-fg-brand-strong sm:hidden"
        >
          {expanded ? "Show less" : "Show all notes"}
        </button>
      )}
    </div>
  );
}
