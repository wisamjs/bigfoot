"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui";
import { ChartCard } from "@/components/shared";
import { BarRows, barCells, ReportTable, type BarRow } from "@/features/reports/report-charts/report-charts";
import {
  gapSentence,
  GROUPING_LABELS,
  replyRate,
  type Gap,
  type RoleGroup,
  type RoleGrouping,
  type WhichRolesReply as Roles,
} from "@/lib/which-roles-reply";

function bar(group: RoleGroup, fill: BarRow["fill"]): BarRow {
  return {
    key: group.name,
    label: group.name,
    value: Math.round(replyRate(group) * 100),
    text: `${group.heardBack} of ${group.count}`,
    fill,
  };
}

/** Bars of each group's heard-back rate, or their table. */
function Groups({ label, rows, tables }: { label: string; rows: BarRow[]; tables: boolean }) {
  return tables ? (
    <ReportTable label={label} head={["Group", "Heard back"]} rows={barCells(rows)} />
  ) : (
    <BarRows label={label} rows={rows} max={100} />
  );
}

/**
 * Reports' Improve tab: heard-back rate by source, level, location, salary, and job board. Only the gaps
 * worth acting on until Show all groups; with none, every group from the start.
 */
export function WhichRolesReply({ roles, tables }: { roles: Roles; tables: boolean }) {
  const [all, setAll] = useState(roles.gaps.length === 0);
  const contentId = useId();
  return (
    <ChartCard title="Which roles reply" meta="All time · groups of 5 or more applications">
      <div id={contentId} className="flex flex-col gap-6">
        {all ? <AllGroups roles={roles} tables={tables} /> : <Gaps gaps={roles.gaps} tables={tables} />}
      </div>
      {roles.gaps.length > 0 && (
        <Button
          variant="secondary"
          className="w-full sm:w-auto sm:self-start"
          aria-expanded={all}
          aria-controls={contentId}
          onClick={() => setAll(!all)}
        >
          {all ? "Show only the big differences" : "Show all groups"}
        </Button>
      )}
    </ChartCard>
  );
}

/** Each gap's sentence over its best and worst groups' bars, side by side where there is room. */
function Gaps({ gaps, tables }: { gaps: Gap[]; tables: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-x-10">
      {gaps.map((gap) => {
        const sentence = gapSentence(gap);
        return (
          <div key={gap.grouping} className="flex min-w-0 flex-col gap-3">
            <p className="m-0 text-sm font-semibold break-words text-heading">{sentence}</p>
            <Groups label={sentence} rows={[bar(gap.best, "brand"), bar(gap.worst, "warning")]} tables={tables} />
          </div>
        );
      })}
    </div>
  );
}

/** Every grouping with all its groups, highest rate first. */
function AllGroups({ roles: { groupings, gaps }, tables }: { roles: Roles; tables: boolean }) {
  return (
    <>
      {gaps.length === 0 && <p className="m-0 text-sm text-body">No big differences yet.</p>}
      {groupings.length === 0 ? (
        <p className="m-0 text-sm text-body">Groups show once 5 applications share a source, level, location, salary, or job board.</p>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-x-10">
          {groupings.map((grouping) => (
            <GroupingBars
              key={grouping.grouping}
              grouping={grouping}
              gap={gaps.find((gap) => gap.grouping === grouping.grouping)}
              tables={tables}
            />
          ))}
        </div>
      )}
    </>
  );
}

/** A grouping's name over its groups' bars, the worst in the warning colour when it is a gap's. */
function GroupingBars({ grouping: { grouping, groups }, gap, tables }: { grouping: RoleGrouping; gap?: Gap; tables: boolean }) {
  const headingId = useId();
  const label = GROUPING_LABELS[grouping];
  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-3">
      <h3 id={headingId} className="m-0 text-sm font-semibold text-heading">
        {label}
      </h3>
      <Groups label={label} rows={groups.map((group) => bar(group, group === gap?.worst ? "warning" : "brand"))} tables={tables} />
    </section>
  );
}
