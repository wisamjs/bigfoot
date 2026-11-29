import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import type { NextRequest } from "next/server";
import type { Session } from "next-auth";
import { describe, expect, it, vi } from "vitest";
import { signInHref } from "@/lib/safe-next";

// auth(handler) attaches the decrypted session as request.auth (null when missing, expired or
// invalid); stand in with a pass-through so the handler can be called with any session.
vi.mock("@/auth", () => ({ auth: (handler: unknown) => handler }));

const { proxy, config } = await import("./proxy");
type Handler = (request: NextRequest & { auth: Session | null }) => Response;

const session: Session = {
  user: { id: "google-123", name: "Sam Rivera", email: "sam@example.com" },
  expires: "2026-12-21T00:00:00.000Z",
};

function request(path: string, auth: Session | null, method = "GET") {
  const url = new URL(path, "http://localhost:3300");
  return { method, auth, nextUrl: url, url: url.href, headers: new Headers() } as unknown as NextRequest & { auth: Session | null };
}

const run = (path: string, auth: Session | null, method?: string) => (proxy as unknown as Handler)(request(path, auth, method)) as Response;

const matches = (path: string) => unstable_doesMiddlewareMatch({ config, url: path });

/** The page renders: no redirect, Next.js carries on to it. */
const renders = (response: Response) => response.headers.get("x-middleware-next") === "1";

describe("proxy", () => {
  it.each(["/", "/sign-in", "/home", "/applications/a1", "/journey/k7Qm2x9PaB", "/privacy", "/no-such-page"])(
    "runs on every page, such as %s",
    (path) => {
      expect(matches(path)).toBe(true);
    },
  );

  it.each(["/api/auth/session", "/_next/static/chunks/app.js", "/_next/image", "/robots.txt", "/sitemap.xml", "/icon-192.png"])(
    "leaves %s alone",
    (path) => {
      expect(matches(path)).toBe(false);
    },
  );

  it.each(["/", "/journey/k7Qm2x9PaB", "/home"])("gives %s a report-only Content Security Policy with a fresh nonce (BIG-19)", (path) => {
    const first = run(path, session).headers.get("content-security-policy-report-only");
    const second = run(path, session).headers.get("content-security-policy-report-only");
    expect(first).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
    expect(first).not.toBe(second);
  });

  it("hands the page the policy whose nonce Next.js puts on its scripts", () => {
    const response = run("/privacy", null);
    const policy = response.headers.get("content-security-policy-report-only");
    expect(response.headers.get("x-middleware-request-content-security-policy-report-only")).toBe(policy);
  });

  it("leaves a Share link's pages to anyone, signed in or not (BIG-197)", () => {
    expect(renders(run("/journey/k7Qm2x9PaB", null))).toBe(true);
    expect(renders(run("/journey/k7Qm2x9PaB", session))).toBe(true);
  });

  it.each(["/", "/sign-in", "/sign-up"])("redirects a job seeker with a valid session from %s to /home", (path) => {
    const response = run(path, session);
    expect(response.status).toBe(307);
    expect(response.headers.get("content-security-policy-report-only")).toContain("default-src 'self'");
    expect(response.headers.get("location")).toBe("http://localhost:3300/home");
  });

  it("sends a signed-in job seeker on to /sign-in's next", () => {
    const response = run(signInHref("/applications/a1/interviews/i1"), session);
    expect(response.headers.get("location")).toBe("http://localhost:3300/applications/a1/interviews/i1");
  });

  it("ignores a next that leaves Bigfoot", () => {
    const response = run(signInHref("//evil.example"), session);
    expect(response.headers.get("location")).toBe("http://localhost:3300/home");
  });

  it("lets a signed-out page render without a valid session", () => {
    expect(renders(run("/", null))).toBe(true);
  });

  it("lets the page render for a session that names no job seeker, as Home would reject it", () => {
    const noEmail = { ...session, user: { id: "google-123" } };
    expect(renders(run("/", noEmail))).toBe(true);
  });

  it("lets the Google button's Server Action POST through", () => {
    expect(renders(run("/sign-in", session, "POST"))).toBe(true);
  });

  it.each(["/home?month=2026-12&day=2026-12-04", "/applications/a1/interviews/i1", "/account", "/account/journey-preview"])(
    "sends a signed-out visitor from %s to /sign-in, with the page as next",
    (path) => {
      const response = run(path, null);
      expect(response.status).toBe(307);
      const location = new URL(response.headers.get("location") ?? "");
      expect(location.pathname).toBe("/sign-in");
      expect(location.searchParams.get("next")).toBe(path);
    },
  );

  it("lets a signed-in job seeker open a signed-in page", () => {
    expect(renders(run("/applications/a1/interviews/i1", session))).toBe(true);
  });

  it("lets a signed-out Server Action POST through to answer for itself", () => {
    expect(renders(run("/applications/a1", null, "POST"))).toBe(true);
  });
});
