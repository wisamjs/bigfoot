// The demo feature's one entry point (CODING_STANDARDS.md, "Where code goes"): what routes and
// other features use, named, never `export *`. Files inside import each other by alias path to the
// file, never through here.

export { DemoBanner } from "@/features/demo/demo-banner/demo-banner";
export {
  DemoAccount,
  DemoApplication,
  DemoApplications,
  DemoHome,
  DemoInterview,
  DemoInterviews,
  DemoJourneyPreview,
  DemoNewInterview,
  DemoPosting,
  DemoPostings,
  DemoReports,
  DemoSharedJourney,
} from "@/features/demo/demo-pages/demo-pages";
export { DemoProvider } from "@/features/demo/demo-provider/demo-provider";
