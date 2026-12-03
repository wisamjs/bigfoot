"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { updateApplicationAction } from "@/app/applications/actions";
import { Badge, Button, Card, CardHeader, CardTitle } from "@/components/ui";
import { CloseDialog } from "@/features/applications";
import type { Application } from "@/lib/applications";
import { plural, type NeedsNudge, type Nudge, type UsualWait } from "@/lib/reports";
import { applicationHref, applicationsHref } from "@/lib/routes";

/** The rows the card shows; its Show all link leads to the rest. */
const ROWS_SHOWN = 4;

/**
 * Needs a nudge (GLOSSARY.md): the Gone quiet and Ghosted applications, past the job seeker's usual
 * wait, so they follow up once or let go. Left out when there are none.
 */
export function NeedsANudge({ needsNudge: { usual, nudges } }: { needsNudge: NeedsNudge }) {
  const titleId = useId();
  const [closing, setClosing] = useState<Application | null>(null);
  if (nudges.length === 0) return null;
  return (
    <Card asChild>
      <section aria-labelledby={titleId} className="flex min-w-0 flex-col">
        <CardHeader className="pb-0">
          <div className="flex flex-col gap-0.5">
            <p className="m-0 type-eyebrow text-body">Needs a nudge · {nudges.length}</p>
            <CardTitle id={titleId} className="type-card-title">
              Past your usual wait
            </CardTitle>
            <p className="m-0 type-meta text-body">{usualWaitText(usual)}</p>
          </div>
        </CardHeader>
        <div className="flex flex-col gap-2 px-4 pt-2 pb-5 sm:px-6 sm:pb-6">
          <ul aria-label="Applications past your usual wait" className="m-0 flex list-none flex-col p-0">
            {nudges.slice(0, ROWS_SHOWN).map((nudge) => (
              <NudgeRow key={nudge.application.id} nudge={nudge} onClose={() => setClosing(nudge.application)} />
            ))}
          </ul>
          {nudges.length > ROWS_SHOWN && (
            // Until the applications list has a Ghosted filter, Applied is the nearest.
            <Button variant="link" className="self-start" asChild>
              <Link href={applicationsHref("applied")}>Show all {nudges.length} in applications</Link>
            </Button>
          )}
        </div>
        {closing && (
          <CloseDialog
            app={closing}
            cause="no_response"
            open
            onConfirm={(changes) => updateApplicationAction(closing.id, changes)}
            onClose={() => setClosing(null)}
          />
        )}
      </section>
    </Card>
  );
}

/** The line under the heading: what the usual wait is, and what to do past it. */
export function usualWaitText({ firstReply, fromHistory, betweenRounds }: UsualWait): string {
  const reply = fromHistory
    ? `9 in 10 of your first replies come within ${plural(firstReply, "day", "days")}`
    : `No reply in ${plural(firstReply, "day", "days")} usually means no reply at all`;
  const rounds = betweenRounds === null ? "" : `, and your rounds are usually ${plural(betweenRounds, "day", "days")} apart`;
  return `${reply}${rounds}. Follow up once, or close it and stop waiting.`;
}

/**
 * One application: the company and its wait on one line, the role under them, and its action, which
 * drops below on a phone. Screen readers hear one sentence in place of the pieces.
 */
function NudgeRow({ nudge, onClose }: { nudge: Nudge; onClose: () => void }) {
  const { application: app, days } = nudge;
  const waited = plural(days, "day", "days");
  const [detail, badge, spoken] =
    nudge.kind === "ghosted"
      ? ["no reply", waited, `no reply in ${waited}`]
      : [
          `since round ${nudge.round}`,
          `${waited} · usually ${nudge.usually}`,
          `nothing since round ${nudge.round}, for ${waited}, where your rounds are usually ${plural(nudge.usually, "day", "days")} apart`,
        ];
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 border-t border-line py-3 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <span className="sr-only">
        {app.company}, {app.title}: {spoken}.
      </span>
      <span aria-hidden className="min-w-0 font-semibold break-words text-heading">
        {app.company}
      </span>
      <span aria-hidden className="justify-self-end sm:row-span-2">
        <Badge tone="warning" pill nowrap>
          {badge}
        </Badge>
      </span>
      <span aria-hidden className="min-w-0 type-meta break-words text-body max-sm:col-span-2 sm:row-start-2">
        {app.title} · {detail}
      </span>
      <span className="max-sm:col-span-2 sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:justify-self-end">
        {nudge.kind === "ghosted" ? (
          <Button variant="link" className="max-sm:min-h-11" aria-label={`Close as No response, ${app.company}`} onClick={onClose}>
            Close as No response
          </Button>
        ) : (
          <Button variant="link" className="max-sm:min-h-11" asChild>
            <Link href={applicationHref(app.id)} aria-label={`Open ${app.company}`}>
              Open
            </Link>
          </Button>
        )}
      </span>
    </li>
  );
}
