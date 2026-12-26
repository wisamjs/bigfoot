import { describe, expect, it } from "vitest";
import { application, interview } from "@/test/applications";
import { applicationAddedHref, applicationHref, categoryQuestionsHref, prefetchHrefs, underBase } from "@/lib/routes";

describe("prefetchHrefs (BIG-205)", () => {
  const app = application("a1", {
    interviews: [
      interview("r1", { at: "2026-11-02T15:00:00Z" }),
      interview("r3", { at: null }),
      interview("r2", { at: "2026-11-09T15:00:00Z" }),
    ],
  });

  it("lists an application page's interview pages from the latest Round to Round 1", () => {
    expect(prefetchHrefs(app)).toEqual([
      "/applications/a1/interviews/r3",
      "/applications/a1/interviews/r2",
      "/applications/a1/interviews/r1",
    ]);
  });

  it("from an interview page, leaves it out and ends with the application page it goes back to", () => {
    expect(prefetchHrefs(app, "r2")).toEqual(["/applications/a1/interviews/r3", "/applications/a1/interviews/r1", "/applications/a1"]);
  });

  it("from an application with no interviews, lists nothing", () => {
    expect(prefetchHrefs(application("a2", { interviews: [] }))).toEqual([]);
  });
});

describe("applicationAddedHref (BIG-283)", () => {
  it("opens the applications list at All with the new application marked", () => {
    expect(applicationAddedHref("a1")).toBe("/applications?added=a1");
  });

  it("escapes an id, as applicationHref does", () => {
    expect(applicationAddedHref("a b&c")).toBe("/applications?added=a+b%26c");
    expect(applicationHref("a b")).toBe("/applications/a%20b");
  });
});

describe("categoryQuestionsHref (BIG-356)", () => {
  it("opens Reports' Improve tab with its questions filtered to the category", () => {
    expect(categoryQuestionsHref("system_design")).toBe("/reports?tab=improve&category=system_design");
  });
});

describe("underBase (BIG-216)", () => {
  it("puts the Demo's base before an app page's address, query and hash included", () => {
    expect(underBase("/demo", "/applications?show=closed")).toBe("/demo/applications?show=closed");
    expect(underBase("/demo", "/applications/a1/interviews/i1#notes")).toBe("/demo/applications/a1/interviews/i1#notes");
    expect(underBase("/demo", "/home")).toBe("/demo/home");
    expect(underBase("/demo", "/journey/abcdefghij")).toBe("/demo/journey/abcdefghij");
  });

  it("leaves other pages, look-alike addresses, already-placed ones, and the signed-in app's as they are", () => {
    expect(underBase("/demo", "/privacy")).toBe("/privacy");
    expect(underBase("/demo", "/")).toBe("/");
    expect(underBase("/demo", "/homes")).toBe("/homes");
    expect(underBase("/demo", "/demo/home")).toBe("/demo/home");
    expect(underBase("", "/home")).toBe("/home");
  });
});
