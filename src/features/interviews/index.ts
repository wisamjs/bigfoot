// The interviews feature's one entry point (CODING_STANDARDS.md, "Where code goes"): what routes and
// other features use, named, never `export *`. Files inside import each other by alias path to the
// file, never through here.

export { InterviewsPage, InterviewsPageSkeleton } from "@/features/interviews/interviews-page/interviews-page";
export { UpcomingInterviews, UpcomingInterviewsSkeleton } from "@/features/interviews/upcoming-interviews/upcoming-interviews";
