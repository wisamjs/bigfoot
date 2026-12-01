"use client";

import { ArrowRight, Lightbulb } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { DaysFromToday, ShortDay } from "@/features/applications/application-when/application-when";
import { interviewHref } from "@/lib/routes";
import { categoryLabel, roundTitle, type PrepLookBack as LookBack, type PrepTakeaway } from "@/lib/applications";

/** Shown on the interview page's prep notes card and the application page's next up card. */
export function PrepLookBack({ lookBack }: { lookBack: LookBack }) {
  const { takeaways, theyAsked } = lookBack;
  if (takeaways.length === 0 && !theyAsked) return null;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {takeaways.length > 0 && (
        <ul aria-label="Takeaways for this interview" className="m-0 flex list-none flex-col gap-3 p-0">
          {takeaways.map((takeaway) => (
            <TakeawayBox key={takeaway.rule} takeaway={takeaway} />
          ))}
        </ul>
      )}
      {theyAsked && <TheyAskedLastTime questions={theyAsked.questions} />}
    </div>
  );
}

/** One from this application names its interview by title; one from elsewhere, by the category they share. */
function TakeawayBox({ takeaway: { rule, application, interview } }: { takeaway: PrepTakeaway }) {
  return (
    <li className="flex min-w-0 gap-3 rounded-card bg-surface p-4">
      <Lightbulb className="mt-0.5 size-5 shrink-0 text-fg-brand" aria-hidden />
      <div className="min-w-0">
        <p className="m-0 text-sm text-body">
          {rule === "same_application" ? (
            <>
              Takeaway from {interview.title}
              {interview.at !== null && (
                <>
                  <Dot />
                  <ShortDay at={interview.at} />
                </>
              )}
            </>
          ) : (
            <>
              From your last {categoryLabel(interview.category)}
              <Dot />
              {application.company}
            </>
          )}
        </p>
        <p className="m-0 mt-1 text-base break-words text-heading">{interview.takeaway}</p>
      </div>
    </li>
  );
}

function Dot() {
  return <span aria-hidden> · </span>;
}

/** What they asked at the application's latest completed interview, as a list. */
function TheyAskedLastTime({ questions }: { questions: string[] }) {
  const headingId = useId();
  // Keyed by their text, numbered when one repeats.
  const seen = new Map<string, number>();
  const items = questions.map((text) => {
    const count = (seen.get(text) ?? 0) + 1;
    seen.set(text, count);
    return { text, key: `${count}:${text}` };
  });
  return (
    <div className="min-w-0 rounded-card bg-surface p-4">
      <h3 id={headingId} className="m-0 type-eyebrow text-body">
        They asked last time
      </h3>
      <ul aria-labelledby={headingId} className="m-0 mt-2 flex list-disc flex-col gap-1 pl-5 text-base text-heading">
        {items.map((item) => (
          <li key={item.key} className="break-words">
            {item.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * One link per upcoming interview it shows on: the next of this application, and the next of the
 * same category elsewhere. Nothing when neither exists yet.
 */
export function TakeawayShowsOn({ showsOn }: { showsOn: PrepTakeaway[] }) {
  if (showsOn.length === 0) return null;
  return (
    <ul aria-label="Shows on" className="m-0 mt-3 flex list-none flex-col gap-1 p-0 type-meta">
      {showsOn.map(({ rule, application, interview, round }) => {
        return (
          <li key={rule}>
            <Link
              href={interviewHref(application.id, interview.id)}
              // Left-aligned, the arrow inline after the last word, however the text wraps.
              className="touch-target justify-start rounded-control text-left text-sm font-medium text-fg-brand transition-colors hover:text-fg-brand-strong"
            >
              <span className="break-words">
                {rule === "same_application"
                  ? `Shows on ${roundTitle(round, interview.title)}, `
                  : `Shows on your next ${categoryLabel(interview.category)}: ${application.company}, `}
                {/* An Unscheduled interview says "date TBD" where a scheduled one says how far off it is. */}
                {interview.at === null ? "date TBD" : <DaysFromToday date={interview.at} />}
                <ArrowRight className="ml-1 inline size-4 align-[-0.2em]" aria-hidden />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
