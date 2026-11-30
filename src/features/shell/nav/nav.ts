/**
 * The top-level signed-in pages, in order (docs/guidelines/ux.md, Navigation 2): pills in the header
 * on wide screens, and the first items of the header's menu on phones (BIG-262).
 */
export const NAV_LINKS = [
  { href: "/home", label: "Home" },
  { href: "/applications", label: "Applications" },
  { href: "/interviews", label: "Interviews" },
] as const;

/** The signed-in pages the header can mark current: each top-level page's. */
export type CurrentPage = (typeof NAV_LINKS)[number]["href"];
