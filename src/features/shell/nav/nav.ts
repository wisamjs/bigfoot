import { BriefcaseBusiness, CalendarPlus } from "lucide-react";
import { ADD_APPLICATION_HREF, ADD_INTERVIEW_HREF } from "@/lib/routes";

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

/**
 * What the header's + adds, in order, each with its page and icon: the wide screen's "+ Add" menu
 * (BIG-272) and the phone's floating + (BIG-271) list the same. The interview's application is not
 * yet chosen.
 */
export const ADDS = [
  { href: ADD_APPLICATION_HREF, label: "Add application", Icon: BriefcaseBusiness },
  { href: ADD_INTERVIEW_HREF, label: "Add interview", Icon: CalendarPlus },
] as const;
