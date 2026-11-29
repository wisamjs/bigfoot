import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

/** The public pages a search engine may list (BIG-19): the landing page and the legal pages. */
export const PUBLIC_PAGES = ["/", "/privacy", "/terms", "/accessibility"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PAGES.map((path) => ({ url: new URL(path, SITE_URL).href }));
}
