import Link from "next/link";
import { cn } from "cn";
import { ChartCard, ColumnBars, type Column } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle, Button } from "@/components/ui";
import { busyDayRates, busyDayTitle, LOAD_WEEKS, type InterviewLoad } from "@/lib/interview-load";
import { plural } from "@/lib/reports";
import { REPORTS_PROGRESS_HREF } from "@/lib/routes";

/**
 * The interviews page's Your load: a bar per week of Scheduled interviews, this week and the next
 * three, and a warning when a busy day ahead is one the job seeker does worse on. Under 1024 px it
 * is the warning and its link alone, and nothing without a warning.
 */
export function InterviewLoadCard({ load: { weeks, busyDay }, className }: { load: InterviewLoad; className?: string }) {
  const columns = weeks.map(({ label, count }, i): Column => ({
    key: label,
    // An empty week keeps a muted sliver on the axis.
    segments: [{ value: count, fill: count === 0 ? "muted" : "brand" }],
    name: `${i === 0 ? label : `Week of ${label}`}: ${plural(count, "interview", "interviews")}`,
    label,
  }));
  return (
    <ChartCard title="Your load" meta={`The next ${LOAD_WEEKS} weeks`} className={cn(!busyDay && "hidden lg:flex", className)}>
      <div className="hidden lg:block">
        <ColumnBars columns={columns} label="Scheduled interviews each week" short />
      </div>
      {busyDay && (
        <Alert variant="warning" layout="inset">
          <div className="flex min-w-0 flex-col gap-0.5">
            <AlertTitle className="text-sm">{busyDayTitle(busyDay)}</AlertTitle>
            <AlertDescription>{busyDayRates(busyDay)}</AlertDescription>
          </div>
        </Alert>
      )}
      <Button asChild variant="link" className="self-start text-sm">
        <Link href={REPORTS_PROGRESS_HREF}>See reports</Link>
      </Button>
    </ChartCard>
  );
}
