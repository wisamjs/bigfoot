// The reports feature's one entry point (CODING_STANDARDS.md, "Where code goes"): what routes and
// other features use, named, never `export *`. Files inside import each other by alias path to the
// file, never through here.

export { ReportsPage, ReportsPageSkeleton } from "@/features/reports/reports-page/reports-page";
