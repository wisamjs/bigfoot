import { ChartCard, ColumnBars } from "@/components/shared";
import { monthName } from "@/features/journey/journey-text/journey-text";
import { shortMonth } from "@/lib/format";
import type { InterviewsByMonth } from "@/lib/journey";

/**
 * Interviews each month (GLOSSARY.md, journey): a bar per month, this one lighter and, from 1024 px,
 * named "so far" (a flex item, so a margin rather than a space parts the words). Rendered in the
 * browser only (JourneyView), so the months are the viewer's.
 */
export function JourneyMonths({ months }: { months: InterviewsByMonth }) {
  return (
    <ChartCard title="Interviews each month" meta={months.line}>
      <ColumnBars
        label="Interviews completed each month"
        columns={months.months.map((month) => ({
          key: month.start.toISOString(),
          segments: [{ value: month.count, fill: month.current ? "brand-faded" : "brand" }],
          name: monthName(month),
          label: (
            <>
              {shortMonth(month.start)}
              {month.current && <span className="ml-1 max-lg:hidden">so far</span>}
            </>
          ),
        }))}
      />
    </ChartCard>
  );
}
