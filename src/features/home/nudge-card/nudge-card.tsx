"use client";

import { CalendarX, Clock, Ghost, Target } from "lucide-react";
import { Link } from "@/components/shared";
import { useId, type ReactElement } from "react";
import { Button, Card, Progress } from "@/components/ui";
import { useToday } from "@/hooks/use-today";
import type { Application } from "@/lib/applications";
import { drySpellTitle, pickNudge, plural, type Nudge, type WeeklyTarget } from "@/lib/reports";
import { REPORTS_HREF } from "@/lib/routes";

type Shown = { icon: ReactElement; title: string; detail: string; target: WeeklyTarget | null };

/** "3 of 5 sent this week": the weekly target's count, the bar's words. */
function sentText({ sent, weekly }: WeeklyTarget): string {
  return `${sent} of ${weekly} sent this week`;
}

/** Each nudge's icon, title, and detail, and the weekly target whose bar it shows, if any. */
export function nudgeText(nudge: Nudge): Shown {
  switch (nudge.kind) {
    case "dry-spell": {
      const { drySpell, target } = nudge;
      const usually =
        drySpell.firstInterview === null
          ? null
          : `You usually get a first interview ${plural(drySpell.firstInterview, "day", "days")} after applying.`;
      const sent = target === null ? null : `${target.sent} of your ${target.weekly} sent this week.`;
      return {
        icon: <CalendarX className="size-5" />,
        title: drySpellTitle(drySpell),
        detail: [usually, sent].filter(Boolean).join(" ") || `Nothing is booked more than 2 weeks ahead.`,
        target,
      };
    }
    case "gone-quiet":
      return {
        icon: <Clock className="size-5" />,
        title: `${nudge.application.company}: ${plural(nudge.days, "day", "days")} since round ${nudge.round}`,
        detail: `Your rounds are usually ${plural(nudge.usually, "day", "days")} apart.`,
        target: null,
      };
    case "ghosted": {
      const { count, usual } = nudge;
      const reply = plural(usual.firstReply, "day", "days");
      return {
        icon: <Ghost className="size-5" />,
        title: count === 1 ? "1 application is Ghosted" : `${count} applications are Ghosted`,
        detail: usual.fromHistory ? `Past your usual ${reply} for a reply.` : `No reply in ${reply} usually means no reply at all.`,
        target: null,
      };
    }
    case "weekly-target":
      return {
        icon: <Target className="size-5" />,
        title: sentText(nudge.target),
        detail: `At your rates, one offer takes about ${plural(nudge.target.perOffer, "application", "applications")}.`,
        target: nudge.target,
      };
  }
}

/**
 * Nudge (GLOSSARY.md): the one most urgent item from Reports' Now tab, on Home, with See reports.
 * Worked out in the browser, which alone knows the viewer's day; left out until then, and when
 * none applies. The icon and title share a line; the detail and the weekly target's bar stack under them.
 */
export function NudgeCard({ applications, className }: { applications: Application[]; className?: string }) {
  const titleId = useId();
  const today = useToday();
  const nudge = today && pickNudge(applications, today);
  if (!nudge) return null;
  const { icon, title, detail, target } = nudgeText(nudge);
  return (
    <Card edge="brand" asChild className={className}>
      <section aria-labelledby={titleId} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
        <div className="flex min-w-0 grow flex-col gap-2">
          <div className="flex items-center gap-3">
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-softer text-fg-brand">
              {icon}
            </span>
            <h2 id={titleId} className="m-0 min-w-0 type-card-title break-words text-heading">
              {title}
            </h2>
          </div>
          <p className="m-0 type-meta break-words text-body sm:pl-13">{detail}</p>
          {target !== null && (
            <Progress aria-label={sentText(target)} value={target.sent} max={target.weekly} className="sm:ml-13 sm:max-w-80" />
          )}
        </div>
        <Button variant="link" className="min-h-11 shrink-0 self-start sm:self-center" asChild>
          <Link href={REPORTS_HREF}>See reports</Link>
        </Button>
      </section>
    </Card>
  );
}
