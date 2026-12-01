import { Bookmark, BriefcaseBusiness, CalendarPlus } from "lucide-react";
import { ADD_APPLICATION_HREF, ADD_INTERVIEW_HREF, POSTINGS_HREF, SAVE_POSTING_HREF } from "@/lib/routes";

/**
 * The top-level signed-in pages, in order (docs/guidelines/ux.md, Navigation 2): pills in the header
 * on wide screens, and the first items of the header's menu on phones (BIG-262). Postings come
 * before applications, as they do in a search (BIG-305).
 */
export const NAV_LINKS = [
  { href: "/home", label: "Home" },
  { href: POSTINGS_HREF, label: "Postings" },
  { href: "/applications", label: "Applications" },
  { href: "/interviews", label: "Interviews" },
] as const;

/** The signed-in pages the header can mark current: each top-level page's. */
export type CurrentPage = (typeof NAV_LINKS)[number]["href"];

/**
 * What the header's + adds, in order, each with its page and icon: the wide screen's "+ Add" menu
 * (BIG-272) and the phone's floating + (BIG-271) list the same. Save posting opens Add application
 * with Save posting as its brand button (BIG-305). The interview's application is not yet chosen.
 */
export const ADDS = [
  { href: ADD_APPLICATION_HREF, label: "Add application", Icon: BriefcaseBusiness },
  { href: SAVE_POSTING_HREF, label: "Save posting", Icon: Bookmark },
  { href: ADD_INTERVIEW_HREF, label: "Add interview", Icon: CalendarPlus },
] as const;
