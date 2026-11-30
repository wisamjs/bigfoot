"use client";

import type { ComponentType } from "react";
import { Card } from "@/components/ui";
import { Lightbulb } from "lucide-react";
import { CelebratingBigfoot, SadBigfoot } from "@/components/shared";
import { ShortDay } from "@/features/applications/application-when/application-when";
import { shortDay } from "@/lib/format";
import { DIDNT_HAPPEN, OUTCOME_OPTIONS, outcomeSummary, parseDay, takeaways, type Application, type Outcome } from "@/lib/applications";

// The card leaves out the year, as the application page's interviews do.

// Bigfoot in the card's top-right corner for an Offer or a Rejection (BIG-227); other outcomes get none.
const OUTCOME_ART: Partial<Record<Outcome, ComponentType<{ className?: string }>>> = {
  offer: CelebratingBigfoot,
  rejected: SadBigfoot,
};

/**
 * A Done application's outcome card (BIG-182), above its interviews card: "Outcome · Nov 16" (its
 * done date, when it has one), the outcome as the heading, how it got there ("After 2 interviews, 27
 * days from applying.") and the outcome note in quotes. Under them, "What you're taking from it":
 * the takeaway for next time of each of its interviews that has one, newest first, each naming its
 * interview ("From Hiring Manager · Nov 12", or "From Leadership · Didn't happen" for an Abandoned
 * one, BIG-222); left out when none has one. An Offer or a Rejection
 * puts Bigfoot in the top-right corner, celebrating or sad (BIG-227).
 */
export function OutcomeCard({ app }: { app: Application }) {
  const taken = takeaways(app);
  if (!app.outcome) return null;
  const Art = OUTCOME_ART[app.outcome];
  const roomForArt = Art ? " pr-16 sm:pr-20" : "";
  return (
    <Card asChild>
      <section aria-labelledby="outcome-title" className="relative flex flex-col gap-5 p-5 sm:p-8">
        {/* Out of the flow, so the card keeps its height: it sits in the top padding and ends level with
            the heading's bottom, above the summary line, which keeps its full width. The label and the
            heading leave room for it on the right. */}
        {Art && <Art className="pointer-events-none absolute top-3 right-4 h-14 w-auto sm:top-4 sm:right-6 sm:h-16" />}
        <div className="min-w-0">
          <p className={`m-0 type-eyebrow text-body${roomForArt}`}>
            Outcome
            {app.done_on && (
              <>
                {" · "}
                <time dateTime={app.done_on}>{shortDay(parseDay(app.done_on))}</time>
              </>
            )}
          </p>
          <h2 id="outcome-title" className={`m-0 mt-1 type-section break-words text-heading${roomForArt}`}>
            {OUTCOME_OPTIONS[app.outcome].label}
          </h2>
          <p className="m-0 mt-2 text-base break-words text-body">
            {outcomeSummary(app)}
            {app.outcome_note && (
              <>
                {" "}
                <q className="whitespace-pre-line text-heading">{app.outcome_note}</q>
              </>
            )}
          </p>
        </div>

        {taken.length > 0 && (
          <div className="rounded-card bg-surface p-4">
            <h3 className="m-0 type-eyebrow text-body">What you’re taking from it</h3>
            <ul className="m-0 mt-3 flex list-none flex-col gap-4 p-0">
              {taken.map(({ from, text }) => (
                <li key={from.id} className="flex gap-3">
                  <Lightbulb className="mt-0.5 size-5 shrink-0 text-fg-brand" aria-hidden />
                  <div className="min-w-0">
                    <p className="m-0 text-base break-words text-heading">{text}</p>
                    <p className="m-0 mt-1 text-sm text-body">
                      From {from.title}
                      {" · "}
                      {from.at === null ? DIDNT_HAPPEN : <ShortDay at={from.at} />}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </Card>
  );
}
