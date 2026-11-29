/**
 * The top-level signed-in pages, in order (docs/guidelines/ux.md, Navigation 2): pills in the header
 * on wide screens, and the first items of the header's menu on phones (BIG-262).
 */
export const NAV_LINKS = [
  { href: "/home", label: "Home" },
  { href: "/applications", label: "Applications" },
] as const;

/** The signed-in pages the header can mark current: each top-level page's. */
export type CurrentPage = (typeof NAV_LINKS)[number]["href"];

/** The Add Application page, opened from the header's + (BIG-271). */
export const ADD_APPLICATION_HREF = "/applications/new";

/** The Add Interview page with no Application chosen, opened from the header's + (BIG-271). */
export const ADD_INTERVIEW_HREF = "/interviews/new";
