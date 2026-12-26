import { interviewsLatestFirst, type Application, type InterviewCategory, type ProgressFilter } from "@/lib/applications";

// The signed-in pages' addresses: links, redirects, and prefetches all build them here, so a Server
// Action and a component agree on them without one importing the other.

/**
 * Add application: followed from a page, it opens as a dialog over that page (a sheet on
 * a phone), and Back closes it. Opened directly, it redirects to the applications list.
 */
export const ADD_APPLICATION_HREF = "/applications/new";

/** Add application's search param that makes Save posting its brand button: `?save=posting`. */
export const SAVE_PARAM = "save";

/**
 * Add application with Save posting as its brand button, as the postings list and the
 * header's Save posting open it. Opened directly, it redirects to the postings list.
 */
export const SAVE_POSTING_HREF = `${ADD_APPLICATION_HREF}?${new URLSearchParams({ [SAVE_PARAM]: "posting" })}`;

/** The postings list. */
export const POSTINGS_HREF = "/postings";

/** Reports, on its Now tab, where Home's nudge and the applications list's summary line send the job seeker. */
export const REPORTS_HREF = "/reports";

/** Reports' Progress tab, where Your load and an application's This process card send the job seeker. */
export const REPORTS_PROGRESS_HREF = "/reports?tab=progress";

/** The Add interview page with no application chosen, opened from the shell's +. */
export const ADD_INTERVIEW_HREF = "/interviews/new";

/** The applications list's search param for its progress filter: `?progress=waiting`. */
export const PROGRESS_PARAM = "progress";

/** The applications list, filtered to one progress value when `progress` names one; All leaves no param. */
export function applicationsHref(progress: ProgressFilter = "all") {
  return progress === "all" ? "/applications" : `/applications?${new URLSearchParams({ [PROGRESS_PARAM]: progress })}`;
}

/** The search param that chooses the Add interview page's application. */
export const APPLICATION_PARAM = "application";

/**
 * The Add interview page with `applicationId` already chosen, from an application's own Add
 * interview. The shell's + opens `ADD_INTERVIEW_HREF`, with none chosen.
 */
export function addInterviewHref(applicationId: string) {
  return `${ADD_INTERVIEW_HREF}?${new URLSearchParams({ [APPLICATION_PARAM]: applicationId })}`;
}

/** The applications list's search param that marks the application just added: `?added=<id>`. */
export const ADDED_PARAM = "added";

/** The applications list as it opens just after adding an application: All, with the new one's row marked. */
export function applicationAddedHref(id: string) {
  return `/applications?${new URLSearchParams({ [ADDED_PARAM]: id })}`;
}

/** The postings list as it opens just after saving a posting, with the new one's row marked. */
export function postingSavedHref(id: string) {
  return `${POSTINGS_HREF}?${new URLSearchParams({ [ADDED_PARAM]: id })}`;
}

/** A posting's own page. Once it is applied to, it redirects to its application's. */
export function postingHref(id: string) {
  return `${POSTINGS_HREF}/${encodeURIComponent(id)}`;
}

/** Reports' search param that filters the Improve tab's questions to one interview category: `?category=system_design`. */
export const REPORT_CATEGORY_PARAM = "category";

/** Reports' Improve tab, its questions filtered to `category`. */
export function categoryQuestionsHref(category: InterviewCategory) {
  return `/reports?${new URLSearchParams({ tab: "improve", [REPORT_CATEGORY_PARAM]: category })}`;
}

/** An application's own page. */
export function applicationHref(id: string) {
  return `/applications/${encodeURIComponent(id)}`;
}

/** An interview's own page, under its application's. */
export function interviewHref(applicationId: string, interviewId: string) {
  return `${applicationHref(applicationId)}/interviews/${encodeURIComponent(interviewId)}`;
}

/**
 * The pages to have ready from an application's page, or with `openInterviewId` from one of its
 * interview pages: its interview pages from the latest Round back to Round 1, leaving out
 * the one open, then from an interview page the application page it goes back to.
 */
export function prefetchHrefs(app: Pick<Application, "id" | "interviews">, openInterviewId?: string): string[] {
  const interviews = interviewsLatestFirst(app)
    .filter((interview) => interview.id !== openInterviewId)
    .map((interview) => interviewHref(app.id, interview.id));
  return openInterviewId ? [...interviews, applicationHref(app.id)] : interviews;
}

/** The interview page's search param that opens Edit details at once, as Add the date does. */
export const EDIT_PARAM = "edit";

/** An interview's page with Edit details open: the application page's Add the date for an Unscheduled interview. */
export function addDateHref(applicationId: string, interviewId: string) {
  return `${interviewHref(applicationId, interviewId)}?${new URLSearchParams({ [EDIT_PARAM]: "details" })}`;
}

/** The application page's search param that says what was just deleted, so it can say so. */
export const DELETED_PARAM = "deleted";

/** An application's page, as it opens just after one of its interviews was deleted from its own page. */
export function interviewDeletedHref(applicationId: string) {
  return `${applicationHref(applicationId)}?${new URLSearchParams({ [DELETED_PARAM]: "interview" })}`;
}

/** Where the Demo (GLOSSARY.md) lives: every signed-in page, and a share link's journey, has a twin under it. */
export const DEMO_BASE = "/demo";

/** The Demo's first page, where Try the Demo opens it. */
export const DEMO_HOME_HREF = `${DEMO_BASE}/home`;

/** The first part of every signed-in page's address, and of a share link's journey. */
const APP_SECTIONS = ["/home", "/applications", "/postings", "/interviews", "/reports", "/account", "/journey"];

/**
 * `href` under `base`, as a page under `base` links: a signed-in page's address, or a share link's
 * journey, gets `base` before it; any other, such as the landing page or the Privacy Policy, stays.
 */
export function underBase(base: string, href: string): string {
  if (!base) return href;
  const path = href.split(/[?#]/, 1)[0];
  return APP_SECTIONS.some((section) => path === section || path.startsWith(`${section}/`)) ? `${base}${href}` : href;
}
