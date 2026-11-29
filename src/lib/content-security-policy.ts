// Each page's Content Security Policy (BIG-19), set by src/proxy.ts with a fresh nonce per request.
import { createHash } from "node:crypto";
import { THEME_SCRIPT } from "./theme-script";

/**
 * Report-only until Sentry shows no violations from real pages, then enforced: change this to
 * "Content-Security-Policy". Next.js reads the nonce from either header on the request.
 */
export const CSP_HEADER = "Content-Security-Policy-Report-Only";

// The theme script (src/features/shell/theme.ts) runs inline in <head> on every page, including
// prerendered ones that can't carry a nonce, so the policy allows it by its hash.
const THEME_SCRIPT_HASH = `'sha256-${createHash("sha256").update(THEME_SCRIPT).digest("base64")}'`;

/** A fresh, unguessable nonce for one request. */
export function newNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}

type CspEnv = { dev: boolean; sentryDsn?: string; sentryEnvironment?: string };

/**
 * The Content Security Policy for one page: scripts only from this origin with the request's
 * nonce (and what they load), images from here and Google profile photos, forms posting here or
 * to Google sign-in, error reports to Sentry, and no framing. Inline style attributes stay
 * allowed: Radix and React set them. Violations are reported to Sentry when it has a DSN.
 */
export function contentSecurityPolicy(nonce: string, { dev, sentryDsn, sentryEnvironment }: CspEnv): string {
  const sentry = sentryDsn ? sentryEndpoints(sentryDsn, sentryEnvironment) : null;
  const directives = [
    "default-src 'self'",
    // React rebuilds server error stacks with eval in development only.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${THEME_SCRIPT_HASH}${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https://lh3.googleusercontent.com",
    "font-src 'self'",
    // Sentry reports go through this app's own tunnel; its origin is allowed too, in case one doesn't.
    `connect-src 'self'${sentry ? ` ${sentry.origin}` : ""}`,
    "form-action 'self' https://accounts.google.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
  ];
  if (sentry) directives.push(`report-uri ${sentry.reportUri}`);
  return directives.join("; ");
}

/** Sentry's origin, and its security-report endpoint, from a DSN (`https://<key>@<host>/<project>`). */
function sentryEndpoints(dsn: string, environment = "development") {
  const url = new URL(dsn);
  const project = url.pathname.replace(/^\//, "");
  const query = new URLSearchParams({ sentry_key: url.username, sentry_environment: environment });
  return { origin: url.origin, reportUri: `${url.origin}/api/${project}/security/?${query}` };
}
