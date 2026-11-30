import { type Tone } from "@/components/ui";
import {
  isAbandoned,
  isUnscheduled,
  type ApplicationGroup,
  type Interview,
  type InterviewCategory,
  type Outcome,
  type AppliedStatus,
} from "@/lib/applications";

// The Badge colour for each value. The values and their labels live in lib/applications.ts;
// which colour a value shows is a presentation choice, so it lives here.

export const STATUS_TONE: Record<AppliedStatus, Tone> = {
  in_progress: "brand",
  done: "gray",
};

export const OUTCOME_TONE: Record<Outcome, Tone> = {
  offer: "dark",
  rejected: "orange",
  position_filled: "green",
  withdrawn: "blue",
  no_open_position: "yellow",
  not_the_right_fit: "gray",
};

/** Each interview category's colour, kept close to the kinds it replaced (docs/adr/0007). */
export const CATEGORY_TONE: Record<InterviewCategory, Tone> = {
  recruiter: "purple",
  hiring_manager: "slate",
  technical: "blue",
  system_design: "slate",
  project_deep_dive: "blue",
  people_management: "yellow",
  project_delivery: "orange",
  collaboration: "green",
  culture: "green",
  decision_maker: "yellow",
};

/**
 * The colour of a completed interview's mark, on the strip and in Home's progress: green
 * while its application is In progress, grey once it is Done and the hiring process is over (BIG-177).
 */
export const COMPLETED_MARK: Record<AppliedStatus, string> = {
  in_progress: "bg-fg-success-strong",
  done: "bg-tone-gray-fg",
};

/**
 * The colour of each progress group's pill (BIG-195), in the applications list, on Home, and in the
 * journey's Where things stand: Waiting in the warning colour, Next round · date TBD neutral
 * (BIG-221), Interview scheduled (the journey's Interviewing) blue, Offer the success colour, Done grey.
 */
export const GROUP_TONE: Record<ApplicationGroup["id"], Tone> = {
  waiting: "warning",
  unscheduled: "neutral",
  scheduled: "blue",
  offer: "success",
  done: "gray",
};

/** An Unscheduled interview's mark: a dashed line in the brand colour (BIG-221). */
export const UNSCHEDULED_MARK = "bg-[repeating-linear-gradient(90deg,var(--brand)_0_6px,transparent_6px_10px)]";

/** The neutral pill of "Next round · date TBD" and "Upcoming · date TBD" (BIG-221): neither warning nor blue. */
export const UNSCHEDULED_PILL = { pill: "border-line-medium bg-card-strong text-heading", dot: "bg-body-subtle" };

/** An Abandoned interview's mark (BIG-222): a dashed grey outline, empty inside, as it never took place. */
export const ABANDONED_MARK = "border border-dashed border-tone-gray-fg";

/** The grey pill of "Didn't happen" on an Abandoned interview's page (BIG-222), as a Done application's Completed ones. */
export const ABANDONED_PILL = { pill: "border-tone-gray-line bg-tone-gray text-tone-gray-fg", dot: "bg-tone-gray-fg" };

/**
 * Each interview's mark, on InterviewStrip (the applications list and the journey) and on the
 * application page's strip: completed ones as COMPLETED_MARK says, an
 * Unscheduled one of an In progress application dashed (UNSCHEDULED_MARK), an Abandoned one of a Done
 * application a dashed grey outline (ABANDONED_MARK), the next one in the brand colour, the ones after
 * it muted.
 */
export function interviewMark(interview: Pick<Interview, "completed" | "at">, status: AppliedStatus, next: boolean): string {
  if (interview.completed) return COMPLETED_MARK[status];
  if (isAbandoned({ status }, interview)) return ABANDONED_MARK;
  if (isUnscheduled(interview)) return UNSCHEDULED_MARK;
  return next ? "bg-brand" : "bg-line-medium";
}
