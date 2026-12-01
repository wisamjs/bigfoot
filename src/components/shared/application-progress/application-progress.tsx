import type { ReactNode } from "react";
import { Badge } from "@/components/ui";
import { InterviewStrip, type StripInterview } from "@/components/shared/interview-strip/interview-strip";
import { GROUP_TONE } from "@/components/shared/status-tone/status-tone";
import type { ApplicationGroup, Status } from "@/lib/applications";

/**
 * An application's progress: its group as a coloured pill and its InterviewStrip, or `noInterviews` in
 * the strip's place. Beside the pill on a phone's stacked row (`inline`), under it in a column.
 */
export function ApplicationProgress({
  group,
  label,
  interviews,
  status,
  inline = false,
  noInterviews,
}: {
  group: ApplicationGroup["id"];
  label: ReactNode;
  interviews: readonly StripInterview[];
  status: Status;
  inline?: boolean;
  noInterviews?: ReactNode;
}) {
  return (
    <div className={`flex min-w-0 gap-x-2 gap-y-1.5 ${inline ? "flex-wrap items-center" : "flex-col items-start"}`}>
      <Badge tone={GROUP_TONE[group]} pill dot nowrap>
        {label}
      </Badge>
      {interviews.length > 0 ? <InterviewStrip interviews={interviews} status={status} /> : noInterviews}
    </div>
  );
}
