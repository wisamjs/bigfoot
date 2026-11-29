// Security headers (BIG-19) that next.config.ts sends on every response. Each page's Content
// Security Policy carries a fresh nonce, so src/proxy.ts sets it (content-security-policy.ts).
/**
 * Sent on every response. Strict-Transport-Security keeps browsers on HTTPS for a year;
 * X-Frame-Options does what the policy's `frame-ancestors 'none'` does, for older browsers and
 * while the policy only reports.
 */
export const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-Frame-Options", value: "DENY" },
];
