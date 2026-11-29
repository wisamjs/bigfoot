import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders, violationSummary } from "./security-headers";

const directives = (policy: string) => new Map(policy.split("; ").map((d) => [d.split(" ")[0], d.slice(d.indexOf(" ") + 1)]));

describe("securityHeaders", () => {
  const headers = new Map(securityHeaders({ dev: false }).map(({ key, value }) => [key, value]));

  it("enforces the Content Security Policy", () => {
    expect(headers.get("Content-Security-Policy")).toBe(contentSecurityPolicy({ dev: false }));
    expect(headers.has("Content-Security-Policy-Report-Only")).toBe(false);
  });

  it("keeps browsers on HTTPS for a year, subdomains too", () => {
    expect(headers.get("Strict-Transport-Security")).toBe("max-age=31536000; includeSubDomains");
  });

  it("stops sniffing, framing, and full addresses in the Referer to other sites, and turns off the camera, microphone, and location", () => {
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()");
  });
});

describe("contentSecurityPolicy", () => {
  const policy = directives(contentSecurityPolicy({ dev: false }));

  it("runs scripts only from Bigfoot", () => {
    expect(policy.get("default-src")).toBe("'self'");
    expect(policy.get("script-src")).toBe("'self' 'unsafe-inline'");
  });

  it("allows only Bigfoot, Google sign-in, and Google profile photos", () => {
    expect(policy.get("img-src")).toBe("'self' blob: data: https://lh3.googleusercontent.com");
    expect(policy.get("form-action")).toBe("'self' https://accounts.google.com");
    expect(policy.get("connect-src")).toBe("'self'");
  });

  it("refuses framing, plugins, and a moved base URL", () => {
    expect(policy.get("frame-ancestors")).toBe("'none'");
    expect(policy.get("object-src")).toBe("'none'");
    expect(policy.get("base-uri")).toBe("'self'");
  });

  it("allows eval in development only, where React rebuilds server error stacks with it", () => {
    expect(directives(contentSecurityPolicy({ dev: true })).get("script-src")).toBe("'self' 'unsafe-inline' 'unsafe-eval'");
  });

  it("reports violations to Bigfoot, which passes them on to Sentry", () => {
    expect(policy.get("report-uri")).toBe("/api/csp-report");
  });
});

describe("violationSummary", () => {
  it("keeps the directive and the blocked origin, and drops the page's address and the rest", () => {
    const report = {
      "csp-report": {
        "document-uri": "https://bigfoot.wisamzaghal.com/journey/k7Qm2x9PaB",
        "effective-directive": "script-src-elem",
        "violated-directive": "script-src-elem",
        "blocked-uri": "https://evil.example/steal.js?token=abc",
      },
    };
    expect(violationSummary(report)).toEqual({ directive: "script-src-elem", blocked: "https://evil.example" });
  });

  it("keeps inline and eval as they are, and falls back to the violated directive's name", () => {
    expect(violationSummary({ "csp-report": { "violated-directive": "script-src 'self'", "blocked-uri": "inline" } })).toEqual({
      directive: "script-src",
      blocked: "inline",
    });
  });

  it("ignores anything that isn't a violation report", () => {
    expect(violationSummary(null)).toBeNull();
    expect(violationSummary({ hello: "world" })).toBeNull();
    expect(violationSummary({ "csp-report": { "effective-directive": 42 } })).toBeNull();
  });
});
