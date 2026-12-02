import { Bookmark, Briefcase, BriefcaseBusiness, Calendar, CalendarPlus, ChartColumn, House, type LucideIcon } from "lucide-react";
import { ADD_APPLICATION_HREF, ADD_INTERVIEW_HREF, POSTINGS_HREF, SAVE_POSTING_HREF } from "@/lib/routes";

/** The groups the top-level pages sit under, in order, in the sidebar and the header's menu. */
export const NAV_GROUPS = ["Overview", "Your search"] as const;

/**
 * The top-level signed-in pages, in order (docs/guidelines/ux.md, Navigation 2), each with its group
 * and icon: the sidebar's links from 1024 px, and the header menu's below it. Postings come before
 * applications, as they do in a search.
 */
export const NAV_LINKS = [
  { href: "/home", label: "Home", group: "Overview", Icon: House },
  { href: "/reports", label: "Reports", group: "Overview", Icon: ChartColumn },
  { href: POSTINGS_HREF, label: "Postings", group: "Your search", Icon: Bookmark },
  { href: "/applications", label: "Applications", group: "Your search", Icon: Briefcase },
  { href: "/interviews", label: "Interviews", group: "Your search", Icon: Calendar },
] as const satisfies readonly { href: string; label: string; group: (typeof NAV_GROUPS)[number]; Icon: LucideIcon }[];

export type NavLink = (typeof NAV_LINKS)[number];

/** The signed-in pages the sidebar and the menu can mark current: each top-level page's. */
export type CurrentPage = NavLink["href"];

/** `NAV_LINKS` under their groups' names, for the sidebar and the header's menu to list alike. */
export const NAV_SECTIONS = NAV_GROUPS.map((group) => ({ group, links: NAV_LINKS.filter((link) => link.group === group) }));

/**
 * What + Add adds, in order, each with its page and icon: the sidebar's menu and the phone's
 * floating + list the same. Save posting opens Add application with Save posting as its brand
 * button. The interview's application is not yet chosen.
 */
export const ADDS = [
  { href: ADD_APPLICATION_HREF, label: "Add application", Icon: BriefcaseBusiness },
  { href: SAVE_POSTING_HREF, label: "Save posting", Icon: Bookmark },
  { href: ADD_INTERVIEW_HREF, label: "Add interview", Icon: CalendarPlus },
] as const;
