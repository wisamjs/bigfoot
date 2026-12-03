"use client";

import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { Alert, AlertDescription, AlertTitle, Button } from "@/components/ui";
import { shortDay } from "@/lib/format";
import { plural, type DrySpell } from "@/lib/reports";
import { ADD_APPLICATION_HREF, POSTINGS_HREF } from "@/lib/routes";

/** The heading: the last day booked, or nothing at all. */
export function drySpellTitle({ lastBooked }: DrySpell): string {
  return lastBooked === null ? "Nothing booked" : `Nothing booked after ${shortDay(lastBooked)}`;
}

/**
 * Dry-spell warning (GLOSSARY.md): nothing booked more than 14 days ahead, how long the job seeker's
 * applications usually take to become a first interview, and where to find more to send.
 */
export function DrySpellWarning({ drySpell, postings, className }: { drySpell: DrySpell; postings: number; className?: string }) {
  const titleId = useId();
  const { firstInterview, fillsWeekOf } = drySpell;
  return (
    <Alert variant="warning" asChild className={className}>
      <section aria-labelledby={titleId}>
        <TriangleAlert aria-hidden />
        <div className="flex min-w-0 flex-col gap-2">
          <AlertTitle asChild>
            <h2 id={titleId}>{drySpellTitle(drySpell)}</h2>
          </AlertTitle>
          {firstInterview !== null && fillsWeekOf !== null && (
            <AlertDescription>
              <p>
                You usually get a first interview {plural(firstInterview, "day", "days")} after applying. What you send this week fills the
                week of {shortDay(fillsWeekOf)}.
              </p>
            </AlertDescription>
          )}
          <Button variant="link" className="self-start" asChild>
            {postings > 0 ? (
              <Link href={POSTINGS_HREF}>Open your {plural(postings, "saved posting", "saved postings")}</Link>
            ) : (
              <Link href={ADD_APPLICATION_HREF}>Add application</Link>
            )}
          </Button>
        </div>
      </section>
    </Alert>
  );
}
