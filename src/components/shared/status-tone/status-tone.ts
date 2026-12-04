import { type Tone } from "@/components/ui";
import {
  type Application,
  type Cause,
  type ApplicationGroup,
  type Interview,
  type InterviewCategory,
  type Outcome,
  type Status,
} from "@/lib/applications";

// The Badge colour for each value. The values and their labels live in lib/applications.ts;
// which colour a value shows is a presentation choice, so it lives here.

export const STATUS_TONE: Record<Status, Tone> = {
  active: "brand",
  closed: "gray",
};

export const OUTCOME_TONE: Record<Outcome, Tone> = {
  offer: "dark",
  no_offer: "gray",
};

export const CAUSE_TONE: Record<Cause, Tone> = {
  rejected: "orange",
  position_filled: "green",
  no_open_position: "yellow",
  no_response: "slate",
  withdrawn: "blue",
  accepted: "dark",
  declined_offer: "purple",
  not_the_right_fit: "gray",
};

/** A Closed application's colour: its cause's when it has one, as closedLabel names it, else its outcome's. */
export function closedTone({ outcome, cause }: Pick<Application, "outcome" | "cause">): Tone {
  if (cause) return CAUSE_TONE[cause];
  return outcome ? OUTCOME_TONE[outcome] : "gray";
}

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
 * while its application is Active, grey once it is Closed and the hiring process is over.
 */
export const COMPLETED_MARK: Record<Status, string> = {
  active: "bg-fg-success-strong",
  closed: "bg-tone-gray-fg",
};

/**
 * The colour of each progress group's pill, in the applications list, on Home, and in the
 * journey's Where things stand: Waiting and Ghosted in the warning colour, Next round · date TBD and Applied neutral,
 * Interview scheduled (the journey's Interviewing) blue, Offer the success colour, Closed grey.
 */
export const GROUP_TONE: Record<ApplicationGroup["id"], Tone> = {
  waiting: "warning",
  applied: "neutral",
  ghosted: "warning",
  unscheduled: "neutral",
  scheduled: "blue",
  offer: "success",
  closed: "gray",
};

/** An Unscheduled interview's mark: a dashed line in the brand colour. */
export const UNSCHEDULED_MARK = "bg-[repeating-linear-gradient(90deg,var(--brand)_0_6px,transparent_6px_10px)]";

/** The neutral pill of an Unscheduled interview: neither warning nor blue. */
export const UNSCHEDULED_PILL = { pill: "border-line-medium bg-card-strong text-heading", dot: "bg-body-subtle" };

/** A Cancelled interview's mark: a dashed grey outline, empty inside, as it never took place. */
export const CANCELLED_MARK = "border border-dashed border-tone-gray-fg";

/** The grey pill of a Cancelled interview's page, as a Closed application's Completed ones. */
export const CANCELLED_PILL = { pill: "border-tone-gray-line bg-tone-gray text-tone-gray-fg", dot: "bg-tone-gray-fg" };

/**
 * What a strip's mark needs of an interview. A viewer's journey never has Cancelled interviews, so
 * its interviews leave `cancelled` out.
 */
export type MarkedInterview = Pick<Interview, "completed" | "at"> & Partial<Pick<Interview, "cancelled">>;

/**
 * Each interview's mark on an application's strip: an Unscheduled one dashed, a Cancelled one a dashed
 * grey outline, the next one in the brand colour, and the ones after it muted.
 */
export function interviewMark(interview: MarkedInterview, status: Status, next: boolean): string {
  if (interview.completed) return COMPLETED_MARK[status];
  if (interview.cancelled) return CANCELLED_MARK;
  if (interview.at === null) return UNSCHEDULED_MARK;
  return next ? "bg-brand" : "bg-line-medium";
}
