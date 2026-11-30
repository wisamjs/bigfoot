"use client";

import { Check, ChevronRight } from "lucide-react";
import { Button, buttonVariants, Collapsible, CollapsibleContent, CollapsibleTrigger, EditMark, MarkdownView } from "@/components/ui";
import { DaysFromToday, InterviewDayTime } from "@/features/applications/application-when/application-when";
import { CategoryBadge } from "@/features/applications/category-badge/category-badge";
import { InterviewItem } from "@/components/shared";
import { interviewHref } from "@/lib/routes";
import { TheyAsked } from "@/features/applications/interview-notes-form/interview-notes-form";
import { DIDNT_HAPPEN, INTERVIEW_NOTES_LABELS, hasInterviewNotes, paragraphs, questions, type Interview } from "@/lib/applications";
import { DATE_TBD } from "@/lib/format";
import { cn } from "cn";

/** Notes longer than this fold on a phone, behind Show all notes. */
const FOLD_LENGTH = 140;

/**
 * One interview in the application page's interviews card (BIG-174): a date tile, its title with its
 * category beside it, its day and time. One still ahead says how far off it is, and Add interview notes while it has none; a
 * still ahead with no date (Unscheduled, BIG-221) has a "TBD" tile and reads "Date TBD"; a
 * Done application's Abandoned one (`abandoned`, BIG-222) has a dashed grey tile and reads "Didn't
 * happen", with its interview notes like a completed one's; a
 * completed one is marked Completed and shows its interview notes in full (BIG-179: how it went, They
 * asked and the takeaway), folded to the first paragraph on a phone behind Show all notes. The title is a link whose area covers the row, so the whole row
 * opens the interview page, where it is edited; the notes sit above that, so their text can be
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
    <InterviewItem
      variant="divided"
      href={interviewHref(applicationId, interview.id)}
      tile={{ at: interview.at, tone: completed ? "muted" : "outline", abandoned }}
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
      subtitle={<When interview={interview} abandoned={abandoned} />}
      mark={<RowEnd over={over} hasNotes={hasInterviewNotes(interview)} />}
    >
      {over && hasInterviewNotes(interview) ? <Notes interview={interview} /> : null}
    </InterviewItem>
  );
}

/** "Didn't happen", "Date TBD", or its day and time, with how far off it is while still ahead. */
function When({ interview, abandoned }: { interview: Interview; abandoned: boolean }) {
  if (abandoned) return <span className="font-medium">{DIDNT_HAPPEN}</span>;
  if (interview.at === null) return <span className="font-medium text-fg-brand">{DATE_TBD}</span>;
  return (
    <>
      <InterviewDayTime at={interview.at} />
      {!interview.completed && (
        <>
          {" · "}
          <DaysFromToday date={interview.at} />
        </>
      )}
    </>
  );
}

/**
 * The row's right edge, for the eye: what opening it is for. The link says it all to screen readers.
 * One that is over, completed or Abandoned, shows Edit's look (BIG-240); one still ahead with no
 * notes shows Add interview notes as the secondary button the interview page has, on wider screens.
 */
function RowEnd({ over, hasNotes }: { over: boolean; hasNotes: boolean }) {
  if (over) return <EditMark className="shrink-0 self-center" />;
  return (
    <span aria-hidden className="flex shrink-0 items-center self-center">
      {!hasNotes && <span className={`${ADD_NOTES_LOOK} hidden sm:inline-flex`}>Add interview notes</span>}
      <ChevronRight className={`size-5 text-body ${hasNotes ? "" : "sm:hidden"}`} />
    </span>
  );
}

/** The interview page's secondary Add interview notes button, followed by the row's hover. */
const ADD_NOTES_LOOK = cn(buttonVariants({ variant: "secondary" }), "group-hover:bg-card-strong group-hover:text-heading");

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
