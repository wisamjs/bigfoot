import type { ReactNode } from "react";
import { Badge } from "@/components/ui";
import { InterviewStrip, type StripInterview } from "@/components/shared/interview-strip/interview-strip";
import { GROUP_TONE } from "@/components/shared/status-tone/status-tone";
import type { ApplicationGroup, AppliedStatus } from "@/lib/applications";

/**
 * An application's progress, in the applications list and the journey's Where things stand: its
 * group as a coloured pill ("Waiting · 13 days", "Interview scheduled", "Offer"), and its
 * InterviewStrip, or `noInterviews` in the strip's place when it has none. Beside the pill on a
 * phone's stacked row (`inline`), under it in a progress column.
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
  status: AppliedStatus;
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
