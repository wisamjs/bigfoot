"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button, Container, LoadingRegion, Skeleton, Card } from "@/components/ui";
import { JourneyApplications } from "@/features/journey/journey-applications/journey-applications";
import { JourneyCalendar } from "@/features/journey/journey-calendar/journey-calendar";
import { JourneyHeader } from "@/features/journey/journey-header/journey-header";
import { JourneyMonths } from "@/features/journey/journey-months/journey-months";
import { JourneyNextInterview } from "@/features/journey/journey-next-interview/journey-next-interview";
import { JourneyRounds } from "@/features/journey/journey-rounds/journey-rounds";
import { FamilyBigfoot } from "@/components/shared";
import { useToday } from "@/hooks/use-today";
import { timeZoneName } from "@/lib/format";
import {
  howFarTitle,
  interviewsByMonth,
  journeyCounts,
  journeyInterviews,
  roundsReached,
  upcomingJourneyInterviews,
  viewerCopy,
  type Journey,
  type JourneyCount,
} from "@/lib/journey";

const COUNT_COLOUR: Record<JourneyCount["id"], string> = {
  offers: "text-fg-success-strong",
  upcoming: "text-fg-brand",
  completed: "text-heading",
  waiting: "text-fg-warning",
};

/**
 * A share link's journey (GLOSSARY.md). Times and days are the viewer's own, so it renders in the
 * browser; the server sends JourneySkeleton. `now` is for stories and tests; the page leaves it out.
 */
export function JourneyView({ id, journey, banner, now: fixedNow }: { id?: string; journey: Journey; banner?: ReactNode; now?: Date }) {
  const today = useToday();
  const now = fixedNow ?? today;
  const copy = viewerCopy(journey.shared_by);
  return (
    <div className="flex min-h-dvh flex-col">
      {banner}
      <JourneyHeader id={id} sharedBy={journey.shared_by} />
      <main id="main" className="flex-1 py-8 sm:py-12">
        <Container className="flex flex-col gap-6 max-sm:px-4">
          <div className="relative pr-20 sm:pr-28">
            {/* Out of the flow, so nothing moves; the padding keeps a long name from running under it.
                Smaller on a phone, where the heading needs the room. */}
            <FamilyBigfoot className="pointer-events-none absolute top-1/2 right-0 h-auto w-16 -translate-y-1/2 sm:w-24" />
            <h1 className="m-0 type-page-title text-heading">{copy.heading}</h1>
            <p className="m-0 mt-2 text-body">
              {now ? `Times are in your time zone (${timeZoneName(now)})` : <Skeleton className="inline-block h-4 w-64" />}
            </p>
          </div>
          {now ? <JourneyBody journey={journey} now={now} /> : <JourneySkeleton />}
        </Container>
      </main>
      <footer className="border-t border-line py-6">
        <Container className="flex flex-wrap items-center justify-between gap-4 text-sm text-body max-sm:px-4">
          <p className="m-0 flex items-center gap-2">
            <Lock className="size-4 shrink-0" aria-hidden />
            {copy.footer}
          </p>
          <Button asChild variant="inline" className="touch-target">
            <Link href="/privacy">Privacy Policy</Link>
          </Button>
        </Container>
      </footer>
    </div>
  );
}

/**
 * On a desktop the counts lead, the two charts sit side by side under them, and the calendar runs
 * down the right; on a phone the next interview leads, as in the designs, and the charts follow the counts.
 */
function JourneyBody({ journey, now }: { journey: Journey; now: Date }) {
  const upcoming = upcomingJourneyInterviews(journey.applications, now);
  const [next, ...after] = upcoming;
  const months = interviewsByMonth(journey, now);
  const rounds = roundsReached(journey.applications);
  const charts = months !== null || rounds.length > 0;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <ul
        aria-label="At a glance"
        className="m-0 grid list-none grid-cols-2 gap-3 p-0 max-lg:order-2 sm:gap-4 lg:col-span-2 lg:grid-cols-4"
      >
        {journeyCounts(journey, now).map((count) => (
          <Card key={count.id} asChild>
            <li className="flex flex-col gap-1 p-4 sm:p-5">
              <span className={`text-3xl leading-none font-bold ${COUNT_COLOUR[count.id]}`}>{count.value}</span>
              <span className="text-sm text-body">{count.label}</span>
            </li>
          </Card>
        ))}
      </ul>
      {charts && (
        <div className="grid gap-6 max-lg:order-2 lg:col-span-2 lg:row-start-2 lg:grid-cols-2">
          {months && <JourneyMonths months={months} />}
          {rounds.length > 0 && <JourneyRounds title={howFarTitle(journey.shared_by)} rounds={rounds} />}
        </div>
      )}
      {next && (
        <div className="max-lg:order-1 lg:col-start-1">
          <JourneyNextInterview next={next} now={now} />
        </div>
      )}
      <div className={`max-lg:order-3 lg:col-start-2 lg:row-span-2 ${charts ? "lg:row-start-3" : "lg:row-start-2"}`}>
        <JourneyCalendar interviews={journeyInterviews(journey.applications)} upcoming={next ? after : []} now={now} />
      </div>
      <div className="max-lg:order-4 lg:col-start-1">
        <JourneyApplications applications={journey.applications} now={now} />
      </div>
    </div>
  );
}

/** The journey while the browser learns the viewer's time zone: the same layout in skeleton shapes. */
export function JourneySkeleton() {
  return (
    <LoadingRegion label="Loading the journey…">
      <div aria-hidden className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-56" />
        <Skeleton className="h-96 lg:row-span-2" />
        <Skeleton className="h-80" />
      </div>
    </LoadingRegion>
  );
}
