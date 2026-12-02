import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

/**
 * robots.txt: crawlers may read the landing page and the legal pages, and nothing a job
 * seeker or a viewer opens. A share link's pages also send X-Robots-Tag: noindex (next.config.ts),
 * which still holds for a crawler that ignores this file.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // cspell:ignore dashboard
      disallow: ["/home", "/dashboard", "/postings", "/applications", "/interviews", "/reports", "/account", "/journey", "/s/", "/api"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
