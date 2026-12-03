import type { PasscodeState } from "@/app/journey/[id]/actions";
import { UNSCHEDULED_PROGRESS_LABEL, waitLabel, type Status } from "@/lib/applications";
import { longMonth } from "@/lib/format";
import {
  LOCKED_MESSAGE,
  viewerCopy,
  waitingDays,
  type JourneyApplication,
  type JourneyGroup,
  type JourneyInterview,
  type JourneyMonth,
} from "@/lib/journey";

// What the journey's components choose to show, as plain functions so each choice has a unit test
// (journey-text.test.ts). `now` is the viewer's: the journey renders in their browser.

/**
 * Where things stand's badge: the group, with the days since applying or since the last
 * Completed interview or, when only Unscheduled
 * interviews are ahead, that the next round's date is TBD.
 */
export function progressLabel(app: Pick<JourneyApplication, "waiting_since">, group: JourneyGroup["id"], now: Date): string {
  if (group === "offer") return "Offer";
  if (group === "scheduled") return "Interviewing";
  if (group === "unscheduled") return UNSCHEDULED_PROGRESS_LABEL;
  return waitLabel(group, waitingDays(app, now));
}

/** An application's status as the journey knows it: an Offer is Closed, anything else Active. */
export function journeyStatus(app: Pick<JourneyApplication, "offer">): Status {
  return app.offer ? "closed" : "active";
}

/** What an Offer shows under Next in Where things stand, and what one with nothing ahead shows. */
export const THINKING_IT_OVER = "Thinking it over";
export const NOTHING_BOOKED = "Nothing booked yet";

/**
 * What Next shows for an application in Where things stand: its interviews still ahead (Scheduled
 * ones by date, then Unscheduled ones), or with none, a line that depends on whether it's an
 * Offer. An Offer lists nothing ahead.
 */
export function journeyNext(app: Pick<JourneyApplication, "offer" | "interviews">): {
  upcoming: JourneyInterview[];
  empty: typeof THINKING_IT_OVER | typeof NOTHING_BOOKED;
} {
  if (app.offer) return { upcoming: [], empty: THINKING_IT_OVER };
  return { upcoming: app.interviews.filter((i) => !i.completed), empty: NOTHING_BOOKED };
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

/** A month's bar's name for a screen reader and its hover: the month and its count, this one marked as under way. */
export function monthName(month: Pick<JourneyMonth, "start" | "count" | "current">): string {
  return `${longMonth(month.start)}${month.current ? " so far" : ""}: ${month.count} ${month.count === 1 ? "interview" : "interviews"}`;
}
