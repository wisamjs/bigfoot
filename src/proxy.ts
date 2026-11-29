import { NextResponse, type NextRequest } from "next/server";
import type { NextAuthRequest } from "next-auth";
import { auth } from "@/auth";
import { toCurrentUser } from "@/lib/current-user";
import { NEXT_PARAM, safeNext, signInHref } from "@/lib/safe-next";
import { contentSecurityPolicy, CSP_HEADER, newNonce } from "@/lib/content-security-policy";
import { sentryEnvironment } from "@/lib/sentry";

/** Pages for signed-out visitors: a signed-in job seeker skips them. */
const SIGNED_OUT_PAGES = new Set(["/", "/sign-in", "/sign-up"]);

/** Pages behind Google sign-in. */
const SIGNED_IN_PAGES = /^\/(home|applications|interviews|account)(\/|$)/;

/**
 * Runs before every page renders. It gives the page its Content Security Policy with a fresh nonce
 * (BIG-19), which Next.js puts on its own scripts. It also redirects with HTTP: a signed-in job
 * seeker goes from the landing page, /sign-in and /sign-up to /home, or to /sign-in's `next` when
 * it is a path on Bigfoot. A signed-out visitor opening a signed-in page goes to /sign-in, with
 * `next` set to that page, so signing in lands back on it. An optimistic check: it only decrypts
 * the session cookie, and Auth.js treats an expired or invalid one as no session. The Data Access
 * Layer (src/lib/dal.ts) stays the real check for every signed-in page and Server Action. A Share
 * link's pages (`/journey/*`) never redirect: a Viewer has no account, and the link and its
 * Passcode are what open it.
 */
export const proxy = auth((request) => {
  const policy = contentSecurityPolicy(newNonce(), {
    dev: process.env.NODE_ENV === "development",
    sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    sentryEnvironment: sentryEnvironment(process.env),
  });
  const response = redirectFor(request) ?? NextResponse.next({ request: { headers: withPolicy(request.headers, policy) } });
  response.headers.set(CSP_HEADER, policy);
  return response;
});

function redirectFor(request: NextAuthRequest) {
  // POSTs are Server Actions (the Google button, saves); each checks the session itself.
  if (request.method !== "GET") return;
  const { pathname, search } = request.nextUrl;
  const signedOutPage = SIGNED_OUT_PAGES.has(pathname);
  if (!signedOutPage && !SIGNED_IN_PAGES.test(pathname)) return;
  const signedIn = toCurrentUser(request.auth) !== null;
  if (signedOutPage) {
    if (!signedIn) return;
    const next = pathname === "/sign-in" ? request.nextUrl.searchParams.get(NEXT_PARAM) : null;
    return redirectTo(safeNext(next), request);
  }
  if (!signedIn) return redirectTo(signInHref(`${pathname}${search}`), request);
}

/** The request's headers plus the policy, where Next.js finds the nonce while it renders. */
function withPolicy(headers: Headers, policy: string) {
  const next = new Headers(headers);
  next.set(CSP_HEADER, policy);
  return next;
}

function redirectTo(path: string, request: NextRequest) {
  return NextResponse.redirect(new URL(path, request.nextUrl));
}

export const config = {
  // Every page: not /api (the API and Auth.js), Next.js's own files, or files with an extension
  // (images, robots.txt, sitemap.xml), which run no script.
  matcher: ["/((?!api/|_next/static/|_next/image|.*\\..*).*)"],
};
