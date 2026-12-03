"use client";

import Link from "next/link";
import { Fragment, useId, type ReactNode } from "react";
import { Badge, Button, Card, Skeleton } from "@/components/ui";
import { CategoryBadge } from "@/components/shared";
import { useToday } from "@/hooks/use-today";
import { nextInterview, type Application } from "@/lib/applications";
import {
  gapDaysText,
  offerChanceText,
  processTimeline,
  timelineText,
  type ProcessGap,
  type ProcessStep,
  type ProcessTimeline,
  type ThisProcess,
  type UsualWait,
} from "@/lib/reports";
import { interviewHref, REPORTS_PROGRESS_HREF } from "@/lib/routes";

/**
 * This process (GLOSSARY.md, application page): the pace as a timeline, a list of rows below 1024 px,
 * then the chance of an Offer and the next round's category record, stacked on a phone.
 */
export function ThisProcessCard({ app, process, usual }: { app: Application; process: ThisProcess; usual: UsualWait }) {
  const titleId = useId();
  // The days since the last round count to the viewer's today, and the dates are in their time zone.
  const today = useToday();
  const next = nextInterview(app);
  const { chance, nextUp } = process;
  return (
    <Card edge="brand" asChild>
      <section aria-labelledby={titleId} className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 id={titleId} className="m-0 type-card-title text-heading">
            This process
          </h2>
          <Button variant="link" asChild className="max-sm:min-h-11">
            <Link href={REPORTS_PROGRESS_HREF}>Compare in reports</Link>
          </Button>
        </div>
        {today === null ? <Skeleton className="h-16 w-full" /> : <Timeline timeline={processTimeline(app, usual, today)} />}
        {(chance !== null || (nextUp !== null && next !== null)) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {chance !== null && (
              <Block label="Chance of an offer" stat={`${Math.round(chance.chance * 100)}%`}>
                {offerChanceText(chance)}
              </Block>
            )}
            {nextUp !== null && next !== null && (
              <Block
                label={
                  <>
                    Next up <CategoryBadge category={nextUp.category} />
                  </>
                }
                stat={`${nextUp.passed} of ${nextUp.known}`}
                // Fewer than half passed: the round to prepare most for.
                warning={2 * nextUp.passed < nextUp.known}
              >
                passed so far.{" "}
                <Button variant="inline" asChild>
                  <Link href={interviewHref(app.id, next.id)}>See your prep notes</Link>
                </Button>
              </Block>
            )}
          </div>
        )}
      </section>
    </Card>
  );
}

/** A figure in its own box: a label, the number, and a line saying what it means. */
function Block({ label, stat, warning = false, children }: { label: ReactNode; stat: string; warning?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-card bg-surface p-4">
      <p className="m-0 flex flex-wrap items-center gap-2 type-eyebrow text-body">{label}</p>
      <p className={`m-0 text-3xl leading-none font-bold ${warning ? "text-fg-warning" : "text-heading"}`}>{stat}</p>
      <p className="m-0 type-meta break-words text-body">{children}</p>
    </div>
  );
}

/**
 * Dots for the steps joined by bars for the gaps from 1024 px, rows of gaps below it; screen readers
 * hear a list of every step and gap in place of both.
 */
function Timeline({ timeline }: { timeline: ProcessTimeline }) {
  const { steps, gaps } = timeline;
  return (
    <div>
      <ol aria-label="Timeline" className="sr-only">
        {timelineText(timeline).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <div aria-hidden className="hidden items-start lg:flex">
        {steps.map((step, i) => (
          <Fragment key={step.label}>
            {i > 0 && <GapBar gap={gaps[i - 1]} ahead={step.ahead} />}
            <StepDot step={step} />
          </Fragment>
        ))}
      </div>
      <ul aria-hidden className="m-0 flex list-none flex-col p-0 lg:hidden">
        {gaps.map((gap, i) => (
          <GapRow key={gap.label} gap={gap} to={steps[i + 1]} />
        ))}
      </ul>
    </div>
  );
}

function StepDot({ step }: { step: ProcessStep }) {
  return (
    <div className="flex w-20 shrink-0 flex-col items-center gap-1 text-center">
      <span className={`size-3.5 rounded-full border-3 border-brand ${step.ahead ? "bg-card" : "bg-brand"}`} />
      <span className="type-meta font-medium break-words text-heading">{step.label}</span>
      {step.when !== null && <span className="type-meta text-body">{step.when}</span>}
    </div>
  );
}

/** A gap's bar, dashed toward a step still ahead, and in the warning colour when Gone quiet. */
function GapBar({ gap, ahead }: { gap: ProcessGap; ahead: boolean }) {
  const days = gapDaysText(gap);
  const bar = gap.quiet ? "border-dashed border-fg-warning" : ahead ? "border-dashed border-brand" : "border-solid border-brand";
  return (
    <div className="flex min-w-8 flex-1 flex-col items-center gap-1 text-center">
      <span className={`mt-1.25 block w-full border-t-3 ${bar}`} />
      {days !== null && (
        <span className={`type-meta ${gap.quiet ? "font-bold text-fg-warning" : "text-body"}`}>
          {days}
          {gap.usually !== null && <span className="block font-normal">{gap.usually}</span>}
        </span>
      )}
    </div>
  );
}

/** A gap as a phone's row, its days and usual wait in a warning badge when Gone quiet. */
function GapRow({ gap, to }: { gap: ProcessGap; to: ProcessStep }) {
  const days = gapDaysText({ ...gap, quiet: false }) ?? to.when;
  const detail = [days, gap.usually].filter((part) => part !== null).join(" · ");
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line py-2.5 first:border-t-0 first:pt-0">
      <span className="type-meta text-body">{gap.label}</span>
      {gap.quiet ? (
        <Badge tone="warning">{detail}</Badge>
      ) : (
        <span className="type-meta text-body">
          {days !== null && <b className="font-semibold text-heading">{days}</b>}
          {gap.usually !== null && ` · ${gap.usually}`}
        </span>
      )}
    </li>
  );
}
