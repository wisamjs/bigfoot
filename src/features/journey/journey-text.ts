import type { PasscodeState } from "@/app/journey/[id]/actions";
import { capitalize, nearness } from "@/features/applications/when-text";
import { calendarDaysBetween, UNSCHEDULED_PROGRESS_LABEL, type Status } from "@/lib/applications";
import { relativeDays, time, weekdayDay, weekdayTime } from "@/lib/format";
import {
  isScheduledJourneyInterview,
  LOCKED_MESSAGE,
  viewerCopy,
  waitingDays,
  type DatedJourneyInterview,
  type JourneyApplication,
  type JourneyGroup,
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
export function journeyStatus(app: Pick<JourneyApplication, "offer">): Status {
  return app.offer ? "done" : "in_progress";
}

/** What comes next for an application in Where things stand. */
export type JourneyNext =
  | { kind: "offer" }
  | { kind: "nothing" }
  | { kind: "unscheduled"; title: string }
  | { kind: "interview"; title: string; at: string; when: string; soon: boolean };

/**
 * An Offer is "Thinking it over"; otherwise its next Scheduled interview's title and when:
 * "Tomorrow · 2:00 PM" (`soon`, in a brand badge), "Wed 11:00 AM" within the week, or "Fri, Dec
 * 4" later; with only Unscheduled ones ahead, the first one's title over "Date TBD" (BIG-221);
 * "Nothing booked yet" without any.
 */
export function journeyNext(app: Pick<JourneyApplication, "offer" | "interviews">, now: Date): JourneyNext {
  if (app.offer) return { kind: "offer" };
  const ahead = app.interviews.filter((i) => !i.completed);
  const next = ahead.find(isScheduledJourneyInterview);
  if (!next) return ahead[0] ? { kind: "unscheduled", title: ahead[0].title } : { kind: "nothing" };
  const at = new Date(next.at);
  const days = calendarDaysBetween(now, at);
  const near = nearness(days);
  const when = near === "soon" ? `${capitalize(relativeDays(days))} · ${time(at)}` : (near === "week" ? weekdayTime : weekdayDay)(at);
  return { kind: "interview", title: next.title, at: next.at, when, soon: near === "soon" };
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
