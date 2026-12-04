"use client";

import type { ComponentType } from "react";
import { Card } from "@/components/ui";
import { Lightbulb } from "lucide-react";
import { CelebratingBigfoot, SadBigfoot } from "@/components/shared";
import { ShortDay } from "@/features/applications/application-when/application-when";
import { DATE_TBD, shortDay } from "@/lib/format";
import { CANCELLED, closedLabel, outcomeSummary, parseDay, takeaways, type Application, type Interview } from "@/lib/applications";

// The card leaves out the year, as the application page's interviews do.

// Bigfoot in the card's top-right corner: celebrating an Offer, sad at the cause Rejected; none for the rest.
const ART: Partial<Record<"offer" | "rejected" | "none", ComponentType<{ className?: string }>>> = {
  offer: CelebratingBigfoot,
  rejected: SadBigfoot,
};

function artKey({ outcome, cause }: Pick<Application, "outcome" | "cause">): keyof typeof ART {
  if (outcome === "offer") return "offer";
  return cause === "rejected" ? "rejected" : "none";
}

/** Its heading is the cause when there is one, else the outcome. */
export function OutcomeCard({ app }: { app: Application }) {
  const taken = takeaways(app);
  if (!app.outcome) return null;
  const Art = ART[artKey(app)];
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
            {app.closed_on && (
              <>
                {" · "}
                <time dateTime={app.closed_on}>{shortDay(parseDay(app.closed_on))}</time>
              </>
            )}
          </p>
          <h2 id="outcome-title" className={`m-0 mt-1 type-section break-words text-heading${roomForArt}`}>
            {closedLabel(app)}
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
                      <FromWhen from={from} />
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

/** When a takeaway's interview was: its day, and Cancelled when it was called off. */
function FromWhen({ from }: { from: Pick<Interview, "at" | "cancelled"> }) {
  if (from.at === null) return <>{from.cancelled ? CANCELLED : DATE_TBD}</>;
  return (
    <>
      <ShortDay at={from.at} />
      {from.cancelled && ` · ${CANCELLED}`}
    </>
  );
}
