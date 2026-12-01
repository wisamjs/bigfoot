"use client";

import { Check } from "lucide-react";
import { Button, Collapsible, CollapsibleContent, CollapsibleTrigger, EditMark, MarkdownView } from "@/components/ui";
import { InterviewTime } from "@/features/applications/application-when/application-when";
import { CategoryBadge } from "@/features/applications/category-badge/category-badge";
import { InterviewItem } from "@/components/shared";
import { interviewHref } from "@/lib/routes";
import { TheyAsked } from "@/features/applications/interview-notes-form/interview-notes-form";
import { INTERVIEW_NOTES_LABELS, hasInterviewNotes, paragraphs, questions, type Interview } from "@/lib/applications";

/** Notes longer than this fold on a phone, behind Show all notes. */
const FOLD_LENGTH = 140;

/**
 * One interview in a day of the application page's interviews card (an InterviewDay, whose tile
 * gives the day): its time, blue `today`, over its title with its category beside it. An
 * Unscheduled one, or a Done application's Abandoned one (`abandoned`), has no time. A completed
 * one is marked Completed; it and an Abandoned one show their interview notes in full (how it went,
 * They asked, and the takeaway), folded to the first paragraph on a phone behind Show all notes, and
 * end in the edit mark; one still ahead ends in a chevron. The title is a link whose area covers the
 * row, so the whole row opens the interview page; the notes sit above that, so their text can be selected.
 */
export function InterviewRow({
  applicationId,
  interview,
  abandoned = false,
  today = false,
}: {
  applicationId: string;
  interview: Interview;
  abandoned?: boolean;
  today?: boolean;
}) {
  const completed = interview.completed;
  // Over either way: it took place, or never will.
  const over = completed || abandoned;
  return (
    <InterviewItem
      href={interviewHref(applicationId, interview.id)}
      overline={interview.at === null || abandoned ? undefined : <Time at={interview.at} today={today} />}
      title={interview.title}
      titleAside={
        <>
          <CategoryBadge category={interview.category} />
          {completed && (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-fg-success-strong">
              <Check className="size-4" aria-hidden />
              Completed
            </span>
          )}
        </>
      }
      // Its notes wait until it's over, so one that is over opens to edit them.
      mark={over ? <EditMark className="shrink-0 self-center" /> : undefined}
    >
      {over && hasInterviewNotes(interview) ? <Notes interview={interview} /> : null}
    </InterviewItem>
  );
}

/** The row's time, "1:30 PM", blue today. */
function Time({ at, today }: { at: string; today: boolean }) {
  return <InterviewTime at={at} className={today ? "text-tone-blue-fg" : undefined} />;
}

/**
 * A completed interview's notes: how it went paragraph by paragraph, They asked as a list, then the
 * takeaway. On a phone, long ones fold (a Collapsible): the first of these shows, cut to three
 * lines, with Show all notes; wider screens always show them all.
 */
function Notes({ interview }: { interview: Interview }) {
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
  const pieces = [
    ...parts.map((part) => <MarkdownView key={part.key} markdown={part.text} headingLevel={4} />),
    ...(asked.length > 0 ? [<TheyAsked key="asked" questions={asked} className="break-words" />] : []),
    ...(takeaway
      ? [
          <p key="takeaway" className="m-0 break-words">
            <span className="font-bold">{INTERVIEW_NOTES_LABELS.takeaway}: </span>
            {takeaway}
          </p>,
        ]
      : []),
  ];
  const folds = pieces.length > 1 || notes.length > FOLD_LENGTH;
  const [first, ...rest] = pieces;
  if (!folds) return <div className="type-body text-heading">{first}</div>;
  return (
    <Collapsible className="group/notes flex flex-col items-start gap-3">
      <div className="flex min-w-0 flex-col gap-3 type-body text-heading">
        {/* Folded on a phone: the first piece, cut to three lines. */}
        <div className="group-data-[state=closed]/notes:max-sm:line-clamp-3">{first}</div>
        {/* In the page while folded, as wider screens show it. */}
        <CollapsibleContent forceMount className="flex flex-col gap-3 data-[state=closed]:max-sm:hidden">
          {rest}
        </CollapsibleContent>
      </div>
      <CollapsibleTrigger asChild>
        <Button variant="link" className="text-sm sm:hidden">
          <span className="group-data-[state=open]/notes:hidden">Show all notes</span>
          <span className="group-data-[state=closed]/notes:hidden">Show less</span>
        </Button>
      </CollapsibleTrigger>
    </Collapsible>
  );
}
