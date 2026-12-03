import {
  CAUSE_GROUPS,
  causeOutcome,
  type Application,
  type ApplicationChanges,
  type Cause,
  type InterviewAnswer,
  type Outcome,
} from "@/lib/applications";

/** What the Close dialog holds: the outcome, the cause, and the outcome note as typed. */
export type Ending = { outcome: Outcome; cause: Cause | null; note: string };

/**
 * Where the Close dialog starts: the application's ending as saved, or No offer, no cause, and no note.
 * Closing with `cause` (Reports' Close as No response) starts on it and the outcome it goes with.
 */
export function startingEnding(app: Pick<Application, "outcome" | "cause" | "outcome_note">, cause?: Cause): Ending {
  if (cause) return { outcome: causeOutcome(cause), cause, note: app.outcome_note ?? "" };
  return { outcome: app.outcome ?? "no_offer", cause: app.cause, note: app.outcome_note ?? "" };
}

/** Switching the outcome clears a cause that goes with the other one. */
export function withOutcome(ending: Ending, outcome: Outcome): Ending {
  return { ...ending, outcome, cause: ending.cause && causeOutcome(ending.cause) !== outcome ? null : ending.cause };
}

/** The cause groups, each with only the causes that go with `outcome`; a group left empty is dropped. */
export function causeGroupsFor(outcome: Outcome) {
  return CAUSE_GROUPS.map((group) => ({ ...group, causes: group.causes.filter((c) => causeOutcome(c) === outcome) })).filter(
    (group) => group.causes.length > 0,
  );
}

/**
 * What the Close dialog saves, in one request. Closing an Active application dates it `today` (the viewer's,
 * as YYYY-MM-DD), or not at all when it was applied for after today, and sends the interview answers; on a
 * Closed one only the ending changes, keeping its closed date. A blank note is none.
 */
export function closeChanges(
  app: Pick<Application, "status" | "applied_on">,
  { outcome, cause, note }: Ending,
  answers: InterviewAnswer[],
  today: string,
): ApplicationChanges {
  const ending = { outcome, cause, outcome_note: note.trim() || null };
  if (app.status === "closed") return ending;
  return { status: "closed", ...ending, closed_on: today >= app.applied_on ? today : null, interviews: answers };
}

/** Reopen: the API clears the outcome, cause, closed date, and outcome note with it. */
export const REOPEN: ApplicationChanges = { status: "active" };
