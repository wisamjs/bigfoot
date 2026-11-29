import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { THEME_SCRIPT } from "@/lib/theme-script";
import { contentSecurityPolicy, newNonce } from "./content-security-policy";

const directives = (policy: string) => new Map(policy.split("; ").map((d) => [d.split(" ")[0], d.slice(d.indexOf(" ") + 1)]));

describe("contentSecurityPolicy", () => {
  const policy = directives(contentSecurityPolicy("abc123==", { dev: false }));

  it("runs only this origin's scripts that carry the request's nonce, and what they load", () => {
    expect(policy.get("script-src")).toMatch(/^'self' 'nonce-abc123==' 'strict-dynamic' /);
    expect(policy.get("script-src")).not.toContain("unsafe-eval");
  });

  it("allows the inline theme script by its hash, since a prerendered page has no nonce", () => {
    const hash = createHash("sha256").update(THEME_SCRIPT).digest("base64");
    expect(policy.get("script-src")).toContain(`'sha256-${hash}'`);
  });

  it("allows only this origin, Google sign-in, and Google profile photos", () => {
    expect(policy.get("default-src")).toBe("'self'");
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
    expect(contentSecurityPolicy("n", { dev: true })).toContain("'unsafe-eval'");
  });

  it("reports violations to Sentry, and allows its origin, when it has a DSN", () => {
    const withSentry = directives(
      contentSecurityPolicy("n", { dev: false, sentryDsn: "https://key123@o1.ingest.sentry.io/456", sentryEnvironment: "production" }),
    );
    expect(withSentry.get("connect-src")).toBe("'self' https://o1.ingest.sentry.io");
    expect(withSentry.get("report-uri")).toBe(
      "https://o1.ingest.sentry.io/api/456/security/?sentry_key=key123&sentry_environment=production",
    );
    expect(policy.has("report-uri")).toBe(false);
  });
});

describe("newNonce", () => {
  it("is new every time, and a valid CSP nonce", () => {
    const nonce = newNonce();
    expect(nonce).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
    expect(newNonce()).not.toBe(nonce);
  });
});
