"use client";

import { ArrowRight } from "lucide-react";
import { useId } from "react";
import { Badge } from "@/components/ui";
import { CategoryBadge, ChartCard } from "@/components/shared";
import { BarRows, barCells, ReportTable, type BarRow } from "@/features/reports/report-charts/report-charts";
import { categoryLabel } from "@/lib/applications";
import { passRate, type Tally, type TakeawayTally, type WhatsHelping as Helping } from "@/lib/whats-helping";

const PREP_NOTES = "Pass rate with prep notes and without";
const TAKEAWAYS = "Before and after your first takeaway";

function tallyText({ passed, known }: Tally): string {
  return `${passed} of ${known}`;
}

function prepRow(key: string, label: string, tally: Tally | null, fill: BarRow["fill"]): BarRow {
  return tally === null
    ? { key, label, value: null, text: "Too few to tell yet" }
    : { key, label, value: Math.round(passRate(tally) * 100), text: tallyText(tally), fill };
}

/**
 * Reports' Improve tab: the pass rate with prep notes against without, then each category's before
 * and after its first takeaway for next time. Left out when neither part has enough to compare.
 */
export function WhatsHelping({ helping, tables }: { helping: Helping; tables: boolean }) {
  const rows = [
    prepRow("with", "With prep notes", helping.prepNotes.with, "brand"),
    prepRow("without", "Without", helping.prepNotes.without, "muted"),
  ];
  return (
    <ChartCard title="What’s helping" meta="All time · your pass rate with and without each habit">
      {tables ? (
        <ReportTable label={PREP_NOTES} head={["Interviews", "Passed"]} rows={barCells(rows)} />
      ) : (
        <BarRows label={PREP_NOTES} rows={rows} max={100} />
      )}
      {helping.takeaways.length > 0 && <Takeaways takeaways={helping.takeaways} tables={tables} />}
    </ChartCard>
  );
}

function Takeaways({ takeaways, tables }: { takeaways: TakeawayTally[]; tables: boolean }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2.5 border-t border-line pt-4">
      <h3 id={headingId} className="m-0 text-sm font-semibold text-heading">
        {TAKEAWAYS}
      </h3>
      {tables ? (
        <ReportTable
          label={TAKEAWAYS}
          head={["Category", "Before", "After"]}
          rows={takeaways.map(({ category, before, after }) => ({
            key: category,
            cells: [categoryLabel(category), tallyText(before), tallyText(after)],
          }))}
        />
      ) : (
        <ul aria-label={TAKEAWAYS} className="m-0 flex list-none flex-col gap-3 p-0">
          {takeaways.map((takeaway) => (
            <TakeawayRow key={takeaway.category} takeaway={takeaway} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** The category, its record before, an arrow, and after, a success badge when it went up. */
function TakeawayRow({ takeaway: { category, before, after } }: { takeaway: TakeawayTally }) {
  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span className="grow">
        <CategoryBadge category={category} />
      </span>
      <span className="type-meta text-body tabular-nums">
        <span className="sr-only">Before: </span>
        {tallyText(before)}
      </span>
      <ArrowRight aria-hidden className="size-4 text-body" />
      <Badge tone={passRate(after) > passRate(before) ? "success" : "neutral"} nowrap>
        <span className="sr-only">after: </span>
        <span className="tabular-nums">{tallyText(after)}</span>
      </Badge>
    </li>
  );
}
