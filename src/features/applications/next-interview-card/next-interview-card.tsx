import { ArrowRight, CalendarPlus, Plus, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { DaysFromToday, InterviewDayTime, InterviewTime } from "@/features/applications/application-when/application-when";
import { CategoryBadge } from "@/features/applications/category-badge/category-badge";
import { DateTile, DateTileSkeleton } from "@/components/shared";
import { Button, DotList, MarkdownView, Card, Skeleton } from "@/components/ui";
import { NO_LOOK_BACK } from "@/features/applications/interview-notes-form/interview-notes-form";
import { PrepLookBack } from "@/features/applications/prep-look-back/prep-look-back";
import { addDateHref, interviewHref } from "@/lib/routes";
import { roundNumber, roundTitle, type Application, type Interview, type PrepLookBack as LookBack } from "@/lib/applications";

/**
 * The application's next interview, first on its page (BIG-174): when it is, its title after its
 * round number ("Round 3 · Retrospective System Design", BIG-190) and its category, and Open
 * interview. Under them, what its prep looks back at (BIG-181): up to two takeaways and They
 * asked last time, as on its interview page. Then its prep notes, or Add prep notes to start them
 * on its interview page: the card is there to get ready, and interview notes come after (BIG-187).
 *
 * On a phone, its date tile has the time under it, so the day and time beside the category are
 * left to screen readers rather than said twice (BIG-263).
 *
 * An Unscheduled interview (BIG-221), next when nothing is Scheduled, has a "TBD" tile, "Next up ·
 * date TBD", and Add the date, which opens its interview page with Edit details open.
 *
 * On Home (`on="home"`, BIG-183), the job seeker's soonest upcoming interview: the
 * line under its title names the company and role too.
 */
export function NextInterviewCard({
  app,
  interview,
  lookBack = NO_LOOK_BACK,
  on = "application",
}: {
  app: Application;
  interview: Interview;
  lookBack?: LookBack;
  on?: "application" | "home";
}) {
  const href = interviewHref(app.id, interview.id);
  const home = on === "home";
  const prepNotes = interview.prep_notes;
  return (
    <Card edge="brand" asChild>
      <section aria-labelledby="next-up-title" className="flex flex-col gap-5 p-5 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="flex shrink-0 flex-col items-center gap-1.5">
            <DateTile at={interview.at} tone="brand" />
            {interview.at !== null && (
              <span aria-hidden className="text-sm font-medium whitespace-nowrap text-heading sm:hidden">
                <InterviewTime at={interview.at} />
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="m-0 type-eyebrow text-fg-brand">
              Next up · <WhenOff at={interview.at} />
            </p>
            <h2 id="next-up-title" className="m-0 mt-1 type-section break-words text-heading">
              {roundTitle(roundNumber(app, interview), interview.title)}
            </h2>
            <p className="m-0 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-base break-words text-body">
              <CategoryBadge category={interview.category} />
              <Where app={app} at={interview.at} home={home} />
            </p>
          </div>
          <OpenInterviewLink href={href} className="hidden shrink-0 sm:inline-flex" />
        </div>

        <PrepLookBack lookBack={lookBack} />

        {prepNotes && (
          <div className="min-w-0">
            <h3 className="m-0 type-eyebrow text-body">Prep notes</h3>
            <MarkdownView markdown={prepNotes} headingLevel={4} className="mt-1 line-clamp-6 text-base text-heading" />
          </div>
        )}

        <Actions
          href={href}
          addDateHref={interview.at === null ? addDateHref(app.id, interview.id) : null}
          prepNotes={Boolean(prepNotes)}
          home={home}
        />
      </section>
    </Card>
  );
}

/**
 * The card while Home loads (BIG-269): its tile, eyebrow, title, and line, and a button, in skeleton
 * shapes, so Home keeps its two columns as it fills in.
 */
export function NextInterviewCardSkeleton() {
  return (
    <Card edge="brand" aria-hidden className="flex flex-col gap-5 p-5 sm:p-8">
      <div className="flex items-start gap-4">
        <DateTileSkeleton />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="block h-4 w-36" />
          <Skeleton className="block h-7 w-72 max-w-full" />
          <Skeleton className="block h-5 w-80 max-w-full" />
        </div>
      </div>
      <Skeleton className="block h-11 w-40" />
    </Card>
  );
}

/** How far off the interview is, "in 2 days", or "date TBD" for an Unscheduled one (BIG-221). */
function WhenOff({ at }: { at: string | null }) {
  return at === null ? <>date TBD</> : <DaysFromToday date={at} />;
}

/**
 * The line beside the category: the day and time, with the company and role first on Home.
 * On a phone, the tile and the time under it already say when, so the day and time are left to
 * screen readers. An Unscheduled interview has no day and time, so only Home's part, or
 * nothing.
 */
function Where({ app, at, home }: { app: Application; at: string | null; home: boolean }) {
  if (!home && at === null) return null;
  return (
    <span className="min-w-0">
      <DotList parts={{ company: home && app.company, role: home && app.title }} />
      {at !== null && (
        <span className="max-sm:sr-only">
          {home && " · "}
          <InterviewDayTime at={at} />
        </span>
      )}
    </span>
  );
}

/**
 * "Open interview →": a CTA link, the card's least important action (buttons.md, Action Hierarchy),
 * as it goes where the title does. Beside the title on wide screens, under the buttons on a phone.
 */
function OpenInterviewLink({ href, className }: { href: string; className: string }) {
  return (
    <Link
      href={href}
      className={`touch-target items-center gap-1.5 rounded-control font-medium text-fg-brand underline underline-offset-4 transition-colors hover:text-fg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${className}`}
    >
      Open interview
      <ArrowRight className="size-4" aria-hidden />
    </Link>
  );
}

/**
 * The card's buttons: Add the date for an Unscheduled interview (`addDateHref`, BIG-221), which
 * opens Edit details on its page, and Add prep notes while it has none; then on a phone, Open
 * interview as a CTA link under them (BIG-258). One brand button per view (BIG-240): Add the date is
 * brand on the application page, but Home has none, so there it is secondary, and Add
 * prep notes always is.
 *
 * On a phone two buttons share one row, splitting it equally (BIG-254), and their icons give way to
 * the label; a lone one keeps its own width and its full label. Only a pair shortens, where half the
 * row is too narrow for a full label (`ButtonLabel`).
 */
function Actions({ href, addDateHref, prepNotes, home }: { href: string; addDateHref: string | null; prepNotes: boolean; home: boolean }) {
  const pair = addDateHref !== null && !prepNotes;
  return (
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      {(addDateHref !== null || !prepNotes) && (
        <div
          className={`flex flex-wrap items-center gap-3 ${pair ? "max-sm:@container max-sm:grid max-sm:w-full max-sm:grid-cols-2" : ""}`}
        >
          {addDateHref && (
            <ActionButton
              href={addDateHref}
              variant={home ? "secondary" : "brand"}
              icon={CalendarPlus}
              full="Add the date"
              short="Date"
              pair={pair}
            />
          )}
          {!prepNotes && <ActionButton href={href} variant="secondary" icon={Plus} full="Add prep notes" short="Prep notes" pair={pair} />}
        </div>
      )}
      {!prepNotes && <span className="hidden text-sm text-body sm:inline">No prep notes yet.</span>}
      <OpenInterviewLink href={href} className="inline-flex sm:hidden" />
    </div>
  );
}

/**
 * One of the card's buttons, named by its full label. In a `pair` on a phone, its icon gives way to
 * the label, which may shorten to `short` (`ButtonLabel`); alone, it shows both in full.
 */
function ActionButton({
  href,
  variant,
  icon: Icon,
  full,
  short,
  pair,
}: {
  href: string;
  variant: "brand" | "secondary";
  icon: LucideIcon;
  full: string;
  short: string;
  pair: boolean;
}) {
  return (
    <Button asChild variant={variant}>
      <Link href={href} aria-label={full}>
        <Icon className={`size-4 ${pair ? "max-sm:hidden" : ""}`} aria-hidden />
        {pair ? <ButtonLabel full={full} short={short} /> : full}
      </Link>
    </Button>
  );
}

/**
 * The label of a button in a pair sharing a phone's row: the full one, or the short one where half
 * the row is too narrow for it (BIG-254). Under 18rem, as on a 320 px phone, "Add prep notes"
 * (101 px) no longer fits its half, and both halves shorten together. The button's `aria-label`
 * keeps the full name either way.
 */
function ButtonLabel({ full, short }: { full: string; short: string }) {
  return (
    <>
      <span className="@max-[18rem]:hidden">{full}</span>
      <span className="hidden @max-[18rem]:inline">{short}</span>
    </>
  );
}
