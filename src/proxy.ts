import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { toCurrentUser } from "@/lib/current-user";
import { NEXT_PARAM, safeNext, signInHref } from "@/lib/safe-next";

/** Pages for signed-out visitors: a signed-in job seeker skips them. */
const SIGNED_OUT_PAGES = new Set(["/", "/sign-in", "/sign-up"]);

/**
 * An optimistic check that only decrypts the session cookie; the Data Access Layer (src/lib/dal.ts)
 * stays the real check. `/journey/*` isn't matched: a viewer has no account, and the link and its
 * passcode are what open it.
 */
export const proxy = auth((request) => {
  // POSTs are Server Actions (the Google button, saves); each checks the session itself.
  if (request.method !== "GET") return;
  const signedIn = toCurrentUser(request.auth) !== null;
  const { pathname, search } = request.nextUrl;
  if (SIGNED_OUT_PAGES.has(pathname)) {
    if (!signedIn) return;
    const next = pathname === "/sign-in" ? request.nextUrl.searchParams.get(NEXT_PARAM) : null;
    return redirectTo(safeNext(next), request);
  }
  if (!signedIn) return redirectTo(signInHref(`${pathname}${search}`), request);
});

function redirectTo(path: string, request: NextRequest) {
  return NextResponse.redirect(new URL(path, request.nextUrl));
}

export const config = {
  matcher: [
    "/",
    "/sign-in",
    "/sign-up",
    "/home",
    "/postings/:path*",
    "/applications/:path*",
    "/interviews/:path*",
    "/reports",
    "/account",
    "/account/journey-preview",
  ],
};
