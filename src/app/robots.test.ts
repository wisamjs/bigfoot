import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

describe("robots.txt", () => {
  const { rules, sitemap: sitemapUrl } = robots();
  const { allow, disallow } = Array.isArray(rules) ? rules[0] : rules;

  it("lets crawlers read the landing page and the legal pages", () => {
    expect(allow).toBe("/");
    for (const page of ["/privacy", "/terms", "/accessibility"]) {
      expect(disallow).not.toContainEqual(expect.stringMatching(new RegExp(`^${page}`)));
    }
  });

  it("keeps crawlers out of every signed-in page, a share link's pages, and the API", () => {
    // cspell:ignore dashboard
    expect(disallow).toEqual(
      expect.arrayContaining([
        "/home",
        "/dashboard",
        "/postings",
        "/applications",
        "/interviews",
        "/reports",
        "/account",
        "/journey",
        "/s/",
        "/api",
      ]),
    );
  });

  it("points at the sitemap", () => {
    expect(sitemapUrl).toBe("https://bigfoot.wisamzaghal.com/sitemap.xml");
  });
});

describe("sitemap.xml", () => {
  it("lists the public pages at Production's address", () => {
    expect(sitemap().map((entry) => entry.url)).toEqual([
      "https://bigfoot.wisamzaghal.com/",
      "https://bigfoot.wisamzaghal.com/privacy",
      "https://bigfoot.wisamzaghal.com/terms",
      "https://bigfoot.wisamzaghal.com/accessibility",
    ]);
  });
});
