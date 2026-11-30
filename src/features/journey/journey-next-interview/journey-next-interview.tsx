import { Info } from "lucide-react";
import { Alert, AlertDescription, Card } from "@/components/ui";
import { DateTile } from "@/components/shared";
import { calendarDaysBetween, INTERVIEW_CATEGORY_EXPLAINED } from "@/lib/applications";
import { dayTime, relativeDays } from "@/lib/format";
import type { DatedJourneyInterview } from "@/lib/journey";

/**
 * The journey's next interview (BIG-197): its date tile, "Next interview · Tomorrow", its title at the
 * company, its day and time in the viewer's time zone, and what this kind of interview is, in plain
 * words. Rendered in the browser only (JourneyView), so `now` is the viewer's.
 */
export function JourneyNextInterview({ next, now }: { next: DatedJourneyInterview; now: Date }) {
  const { application, interview } = next;
  const at = new Date(interview.at);
  const when = relativeDays(calendarDaysBetween(now, at));
  return (
    <Card edge="brand" asChild>
      <section aria-labelledby="journey-next-title" className="flex flex-col gap-5 p-5 sm:p-8">
        <div className="flex items-start gap-4">
          <DateTile at={interview.at} tone="brand" />
          <div className="min-w-0 flex-1">
            <p className="m-0 type-eyebrow text-fg-brand">Next interview · {when}</p>
            <h2 id="journey-next-title" className="m-0 mt-1 type-section break-words text-heading">
              {interview.title} at {application.company}
            </h2>
            <p className="m-0 mt-1 text-base text-body">
              <time dateTime={interview.at}>{dayTime(at)}</time> your time
            </p>
          </div>
        </div>
        <Alert variant="neutral" layout="inset">
          <Info aria-hidden />
          <AlertDescription>
            <p>
              <strong className="font-semibold text-heading">What this is:</strong> {INTERVIEW_CATEGORY_EXPLAINED[interview.category]}
            </p>
          </AlertDescription>
        </Alert>
      </section>
    </Card>
  );
}
