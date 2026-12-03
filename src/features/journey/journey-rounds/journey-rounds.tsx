import { cn } from "cn";
import { ChartCard } from "@/components/shared";
import type { RoundReached } from "@/lib/journey";

/**
 * How far they've got (GLOSSARY.md, journey): each Active application with a completed interview,
 * its round as filled steps out of the furthest one's, and as text. On a phone, the text alone.
 */
export function JourneyRounds({ title, rounds }: { title: string; rounds: RoundReached[] }) {
  const furthest = Math.max(0, ...rounds.map(({ round }) => round));
  return (
    <ChartCard title={title} meta="Active applications with a completed interview">
      <ul aria-label="Round reached" className="m-0 flex list-none flex-col gap-3 p-0">
        {rounds.map(({ application, round }) => (
          <li key={`${application.company}|${application.title}|${application.applied_on}`} className="flex items-center gap-3 text-sm">
            <span className="min-w-0 flex-1 font-semibold break-words text-heading">{application.company}</span>
            <span aria-hidden className="flex shrink-0 gap-1 max-sm:hidden">
              {Array.from({ length: furthest }, (_, step) => (
                <span key={step} className={cn("h-2 w-4.5 rounded-full", step < round ? "bg-brand" : "bg-surface")} />
              ))}
            </span>
            <span className="shrink-0 whitespace-nowrap text-body tabular-nums">Round {round}</span>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}
