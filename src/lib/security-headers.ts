// Security headers (BIG-19) that next.config.ts sends on every response.
// No "@/" imports: next.config.ts imports this file outside the bundler.

type Env = { dev: boolean; sentryDsn?: string; sentryEnvironment?: string };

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
 * and Google profile photos, forms posting to Bigfoot or Google sign-in, error reports to Sentry,
 * and no framing, plugins or moved base URL. Browsers report violations straight to Sentry when
 * it has a DSN, with their IP address and the page's address (the Privacy Policy says so).
 *
 * Inline scripts are allowed, so there is no nonce. Cache Components renders each page's shell
 * without a request, so its inline scripts (the theme script, React's Flight data) can't carry
 * one, and a nonce policy would block every page. React escapes what it renders, so a job
 * seeker's text can't become one of those scripts.
 */
export function contentSecurityPolicy({ dev, sentryDsn, sentryEnvironment }: Env): string {
  const sentry = sentryDsn ? sentryEndpoints(sentryDsn, sentryEnvironment) : null;
  const directives = [
    "default-src 'self'",
    // React rebuilds server error stacks with eval in development only.
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    // Radix and React set inline style attributes.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https://lh3.googleusercontent.com",
    "font-src 'self'",
    // Error reports go through Bigfoot's own Sentry tunnel; Sentry's origin is allowed in case one doesn't.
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
