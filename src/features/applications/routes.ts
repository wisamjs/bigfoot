import { ADD_APPLICATION_HREF, ADD_INTERVIEW_HREF } from "@/features/shell/nav";
import { interviewsLatestFirst, type Application, type ProgressFilter } from "@/lib/applications";

// The add pages' addresses live with the header's +, which links to them too (BIG-271).
export { ADD_APPLICATION_HREF };

/** The Applications list's search param for its Progress filter (BIG-252): `?progress=waiting`. */
export const PROGRESS_PARAM = "progress";

/** The Applications list, filtered to one Progress value when `progress` names one; All leaves no param. */
export function applicationsHref(progress: ProgressFilter = "all") {
  return progress === "all" ? "/applications" : `/applications?${new URLSearchParams({ [PROGRESS_PARAM]: progress })}`;
}

/** The search param that chooses the Add Interview page's Application. */
export const APPLICATION_PARAM = "application";

/** The Add Interview page, with an Application already chosen when `applicationId` is given. */
export function addInterviewHref(applicationId?: string) {
  if (!applicationId) return ADD_INTERVIEW_HREF;
  return `${ADD_INTERVIEW_HREF}?${new URLSearchParams({ [APPLICATION_PARAM]: applicationId })}`;
}

/** The search param that marks an Application page opened just after adding it. */
export const ADDED_PARAM = "added";

/** An Application's own page, or with `added`, as it opens just after the Application was added. */
export function applicationHref(id: string, { added = false }: { added?: boolean } = {}) {
  const path = `/applications/${encodeURIComponent(id)}`;
  return added ? `${path}?${ADDED_PARAM}=1` : path;
}

/** An Interview's own page, under its Application's. */
export function interviewHref(applicationId: string, interviewId: string) {
  return `${applicationHref(applicationId)}/interviews/${encodeURIComponent(interviewId)}`;
}

/**
 * The pages to have ready from an Application's page, or with `openInterviewId` from one of its
 * Interview pages (BIG-205): its Interview pages from the latest Round back to Round 1, leaving out
 * the one open, then from an Interview page the Application page it goes back to.
 */
export function prefetchHrefs(app: Pick<Application, "id" | "interviews">, openInterviewId?: string): string[] {
  const interviews = interviewsLatestFirst(app)
    .filter((interview) => interview.id !== openInterviewId)
    .map((interview) => interviewHref(app.id, interview.id));
  return openInterviewId ? [...interviews, applicationHref(app.id)] : interviews;
}

/** The Interview page's search param that opens Edit details at once, as Add the date does. */
export const EDIT_PARAM = "edit";

/** An Interview's page with Edit details open: the Application page's Add the date for an Unscheduled Interview. */
export function addDateHref(applicationId: string, interviewId: string) {
  return `${interviewHref(applicationId, interviewId)}?${new URLSearchParams({ [EDIT_PARAM]: "details" })}`;
}

/** The Application page's search param that says what was just deleted, so it can say so. */
export const DELETED_PARAM = "deleted";

/** An Application's page, as it opens just after one of its Interviews was deleted from its own page. */
export function interviewDeletedHref(applicationId: string) {
  return `${applicationHref(applicationId)}?${new URLSearchParams({ [DELETED_PARAM]: "interview" })}`;
}
