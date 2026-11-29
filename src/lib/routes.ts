import { interviewsLatestFirst, type Application, type ProgressFilter } from "@/lib/applications";

// The signed-in pages' addresses: links, redirects, and prefetches all build them here, so a Server
// Action and a component agree on them without one importing the other.

/** The Add application page, opened from the header's + (BIG-271). */
export const ADD_APPLICATION_HREF = "/applications/new";

/** The Add interview page with no application chosen, opened from the header's + (BIG-271). */
export const ADD_INTERVIEW_HREF = "/interviews/new";

/** The applications list's search param for its progress filter (BIG-252): `?progress=waiting`. */
export const PROGRESS_PARAM = "progress";

/** The applications list, filtered to one progress value when `progress` names one; All leaves no param. */
export function applicationsHref(progress: ProgressFilter = "all") {
  return progress === "all" ? "/applications" : `/applications?${new URLSearchParams({ [PROGRESS_PARAM]: progress })}`;
}

/** The search param that chooses the Add interview page's application. */
export const APPLICATION_PARAM = "application";

/** The Add interview page, with an application already chosen when `applicationId` is given. */
export function addInterviewHref(applicationId?: string) {
  if (!applicationId) return ADD_INTERVIEW_HREF;
  return `${ADD_INTERVIEW_HREF}?${new URLSearchParams({ [APPLICATION_PARAM]: applicationId })}`;
}

/** The search param that marks an application page opened just after adding it. */
export const ADDED_PARAM = "added";

/** An application's own page, or with `added`, as it opens just after the application was added. */
export function applicationHref(id: string, { added = false }: { added?: boolean } = {}) {
  const path = `/applications/${encodeURIComponent(id)}`;
  return added ? `${path}?${ADDED_PARAM}=1` : path;
}

/** An interview's own page, under its application's. */
export function interviewHref(applicationId: string, interviewId: string) {
  return `${applicationHref(applicationId)}/interviews/${encodeURIComponent(interviewId)}`;
}

/**
 * The pages to have ready from an application's page, or with `openInterviewId` from one of its
 * interview pages (BIG-205): its interview pages from the latest Round back to Round 1, leaving out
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
