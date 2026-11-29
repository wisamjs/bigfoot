// The landing feature's one entry point (CODING_STANDARDS.md, "Where code goes"): what routes and
// other features use, named, never `export *`. Files inside import each other by alias path to the
// file, never through here.

export { AccountDeletedNotice } from "@/features/landing/account-deleted-notice/account-deleted-notice";
export { Footer } from "@/features/landing/footer/footer";
export { LandingPage } from "@/features/landing/landing-page/landing-page";
