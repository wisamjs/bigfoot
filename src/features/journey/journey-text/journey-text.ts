import type { PasscodeState } from "@/app/journey/[id]/actions";
import { UNSCHEDULED_PROGRESS_LABEL, type AppliedStatus } from "@/lib/applications";
import {
  LOCKED_MESSAGE,
  viewerCopy,
  waitingDays,
  type DatedJourneyInterview,
  type JourneyApplication,
  type JourneyGroup,
  type JourneyInterview,
} from "@/lib/journey";

// What the journey's components choose to show, as plain functions so each choice has a unit test
// (journey-text.test.ts). `now` is the viewer's: the journey renders in their browser.

/**
 * Where things stand's badge: "Offer", "Interviewing", "Next round · date TBD" (only Unscheduled
 * interviews ahead, BIG-221), or "Waiting · 13 days" ("Waiting" with no date to count from).
 */
export function progressLabel(app: Pick<JourneyApplication, "waiting_since">, group: JourneyGroup["id"], now: Date): string {
  if (group === "offer") return "Offer";
  if (group === "scheduled") return "Interviewing";
  if (group === "unscheduled") return UNSCHEDULED_PROGRESS_LABEL;
  const days = waitingDays(app, now);
  return days === null ? "Waiting" : `Waiting · ${days} ${days === 1 ? "day" : "days"}`;
}

/** An application's status as the journey knows it: an Offer is Done, anything else In progress. */
export function journeyStatus(app: Pick<JourneyApplication, "offer">): AppliedStatus {
  return app.offer ? "done" : "in_progress";
}

/** What an Offer shows under Next in Where things stand, and what one with nothing ahead shows. */
export const THINKING_IT_OVER = "Thinking it over";
export const NOTHING_BOOKED = "Nothing booked yet";

/**
 * What Next shows for an application in Where things stand: its interviews still ahead (Scheduled
 * ones by date, then Unscheduled ones), or with none, "Thinking it over" for an Offer and "Nothing
 * booked yet" otherwise. An Offer lists nothing ahead.
 */
export function journeyNext(app: Pick<JourneyApplication, "offer" | "interviews">): {
  upcoming: JourneyInterview[];
  empty: typeof THINKING_IT_OVER | typeof NOTHING_BOOKED;
} {
  if (app.offer) return { upcoming: [], empty: THINKING_IT_OVER };
  return { upcoming: app.interviews.filter((i) => !i.completed), empty: NOTHING_BOOKED };
}

/** A calendar day's dot: the brand colour while any of its interviews is ahead, grey once all are done, none without any. */
export function dayDotClasses(items: DatedJourneyInterview[], now: Date): string {
  if (items.length === 0) return "";
  return items.some((d) => new Date(d.interview.at) > now) ? "bg-brand" : "bg-body-subtle";
}

/**
 * What the passcode page says under the field after a try: locked (on load or by this try) wins,
 * then a wrong passcode, then a server that couldn't be reached, then a try turned away before it
 * reached the server; nothing before any try.
 */
export function passcodeError(status: PasscodeState["status"], locked: boolean, sharedBy: string | null): string | undefined {
  if (locked || status === "locked") return LOCKED_MESSAGE;
  if (status === "wrong") return viewerCopy(sharedBy).wrongPasscode;
  if (status === "error") return "Couldn’t reach Bigfoot’s server. Try again.";
  if (status === "busy") return "Too many tries from this network. Wait a minute and try again.";
  return undefined;
}
