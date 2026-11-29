// Security headers (BIG-19) that next.config.ts sends on every response.
// No "@/" imports: next.config.ts imports this file outside the bundler.

type Env = { dev: boolean };

/** Where browsers report what the policy blocked; src/app/api/csp-report/route.ts passes it on to Sentry. */
export const CSP_REPORT_PATH = "/api/csp-report";

/**
 * Every response's headers. Strict-Transport-Security keeps browsers on HTTPS for a year.
 * X-Frame-Options repeats the policy's `frame-ancestors 'none'` for older browsers.
 */
export function securityHeaders(env: Env) {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(env) },
    { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    { key: "X-Frame-Options", value: "DENY" },
  ];
}

/**
 * The Content Security Policy: scripts, styles and fonts only from Bigfoot, images from Bigfoot
 * and Google profile photos, forms posting to Bigfoot or Google sign-in, and no framing, plugins
 * or moved base URL. Error reports reach Sentry through Bigfoot's own tunnel, so `connect-src`
 * needs only Bigfoot. Violations are reported to Bigfoot too, which tells Sentry without the
 * Viewer's IP address or the page's address.
 *
 * Inline scripts are allowed, so there is no nonce. Cache Components renders each page's shell
 * without a request, so its inline scripts (the theme script, React's Flight data) can't carry
 * one, and a nonce policy would block every page. React escapes what it renders, so a job
 * seeker's text can't become one of those scripts.
 */
export function contentSecurityPolicy({ dev }: Env): string {
  return [
    "default-src 'self'",
    // React rebuilds server error stacks with eval in development only.
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    // Radix and React set inline style attributes.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https://lh3.googleusercontent.com",
    "font-src 'self'",
    "connect-src 'self'",
    "form-action 'self' https://accounts.google.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    `report-uri ${CSP_REPORT_PATH}`,
  ].join("; ");
}

/** What a browser's violation report says, cut down to what Sentry needs: the directive, and the blocked origin. */
export function violationSummary(report: unknown): { directive: string; blocked: string } | null {
  const body = (report as { "csp-report"?: Record<string, unknown> } | null)?.["csp-report"];
  const directive = body?.["effective-directive"] ?? body?.["violated-directive"];
  if (typeof directive !== "string") return null;
  return { directive: directive.split(" ")[0].slice(0, 64), blocked: blockedOrigin(body?.["blocked-uri"]) };
}

/** `inline`, `eval` and the like as they are; a URL as its origin only, with no path or query. */
function blockedOrigin(uri: unknown): string {
  if (typeof uri !== "string" || !uri) return "unknown";
  try {
    return new URL(uri).origin;
  } catch {
    return uri.slice(0, 32);
  }
}
