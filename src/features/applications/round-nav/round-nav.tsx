import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "@/components/shared";
import { interviewHref } from "@/lib/routes";
import { roundNumber, type Application, type Interview } from "@/lib/applications";

const linkClasses =
  "touch-target inline-flex min-w-0 items-center gap-1.5 rounded-control text-base font-semibold text-fg-brand transition-colors hover:text-fg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/** A side without an interview stays empty; nothing at all when this is the only one. */
export function RoundNav({ app, interview }: { app: Application; interview: Interview }) {
  const round = roundNumber(app, interview);
  const byRound = (r: number) => app.interviews.find((i) => roundNumber(app, i) === r);
  const previous = byRound(round - 1);
  const next = byRound(round + 1);
  if (!previous && !next) return null;
  return (
    <nav aria-label="Other rounds" className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      {previous ? (
        <Link href={interviewHref(app.id, previous.id)} className={linkClasses}>
          <ArrowLeft className="size-4" aria-hidden />
          <span className="break-words">
            <span className="sr-only">Previous: </span>
            <RoundLabel round={round - 1} title={previous.title} />
          </span>
        </Link>
      ) : (
        <span className="hidden sm:block" />
      )}
      {next && (
        <Link href={interviewHref(app.id, next.id)} className={`${linkClasses} sm:ml-auto sm:text-right`}>
          <span className="break-words">
            <span className="sr-only">Next: </span>
            <RoundLabel round={round + 1} title={next.title} />
          </span>
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
    </nav>
  );
}

/** The round and title, with the round shortened on a phone. */
function RoundLabel({ round, title }: { round: number; title: string }) {
  return (
    <>
      <span className="sm:hidden">R{round}</span>
      <span className="hidden sm:inline">Round {round}</span> · {title}
    </>
  );
}
