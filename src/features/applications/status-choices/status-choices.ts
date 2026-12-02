import { OUTCOME_OPTIONS, OUTCOMES, type Application, type Status, type Outcome } from "@/lib/applications";

/**
 * What a pick saves: the status and outcome the application ends up with, and the closed date and
 * outcome note that go with them. Closing an Active application dates it today (the
 * viewer's today); Reopen clears both.
 */
export type StatusChange = { status: Status; outcome: Outcome | null; closed_on?: string | null; outcome_note?: null };

export type StatusChoice = { label: string; change: StatusChange; separated?: boolean };

/**
 * `today` is the viewer's, as YYYY-MM-DD. Changing a Closed application's outcome keeps its closed date;
 * an application applied for after today can't have ended today, so closing it gives none.
 */
export function statusChoices(app: Pick<Application, "status" | "outcome" | "applied_on">, today: string): StatusChoice[] {
  const closed = app.status === "closed";
  const marks = OUTCOMES.filter((outcome) => outcome !== app.outcome).map((outcome): StatusChoice => ({
    label: `Mark ${OUTCOME_OPTIONS[outcome].label}`,
    change: closed ? { status: "closed", outcome } : { status: "closed", outcome, closed_on: today >= app.applied_on ? today : null },
  }));
  if (!closed) return marks;
  return [...marks, { label: "Reopen", change: { status: "active", outcome: null, closed_on: null, outcome_note: null }, separated: true }];
}
