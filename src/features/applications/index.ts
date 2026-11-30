// The applications feature's one entry point (CODING_STANDARDS.md, "Where code goes"): what routes and
// other features use, named, never `export *`. Files inside import each other by alias path to the
// file, never through here.

export { AddApplicationDialog } from "@/features/applications/add-application-dialog/add-application-dialog";
export { AddApplicationLink, AddInterviewLink, EmptyAddApplicationLink } from "@/features/applications/add-links/add-links";
export { ApplicationList } from "@/features/applications/application-list/application-list";
export { NOT_FOUND_TITLE } from "@/features/applications/application-not-found/application-not-found";
export {
  ApplicationNotFoundPage,
  ApplicationPage,
  ApplicationPageSkeleton,
  ShortlistedApplicationPage,
} from "@/features/applications/application-page/application-page";
export { ApplicationsPage, ApplicationsPageSkeleton } from "@/features/applications/applications-page/applications-page";
export {
  INTERVIEW_NOT_FOUND_TITLE,
  InterviewNotFoundPage,
  InterviewPage,
  InterviewPageSkeleton,
} from "@/features/applications/interview-page/interview-page";
export { NewInterviewForm } from "@/features/applications/new-interview-form/new-interview-form";
export { NextInterviewCard } from "@/features/applications/next-interview-card/next-interview-card";
export { EmptyApplications, NoApplications } from "@/features/applications/no-applications/no-applications";
