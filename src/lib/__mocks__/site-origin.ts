// Storybook's stand-in for ../site-origin.ts (sb.mock in .storybook/preview.tsx): production's address,
// so a page's picture is the same whatever port the story tests' server took.
import { fn } from "storybook/test";
import type * as origin from "@/lib/site-origin";
import { SITE_URL } from "@/lib/site-url";

export const siteOrigin = fn<typeof origin.siteOrigin>(() => SITE_URL);
