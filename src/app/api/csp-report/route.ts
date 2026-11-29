import * as Sentry from "@sentry/nextjs";
import { violationSummary } from "@/lib/security-headers";

/**
 * A browser's report of what the Content Security Policy blocked (BIG-19). Sentry hears only the
 * directive and the blocked origin: not the page's address, which on a Share link holds its id,
 * and not the browser's IP address, as a report sent straight to Sentry would.
 */
export async function POST(request: Request) {
  const summary = violationSummary(await request.json().catch(() => null));
  if (summary) {
    Sentry.captureMessage(`Content Security Policy blocked ${summary.blocked} (${summary.directive})`, {
      level: "warning",
      tags: { csp_directive: summary.directive },
    });
  }
  return new Response(null, { status: 204 });
}
