import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { assertEnv, inProduction } from "./src/lib/env";
import { securityHeaders } from "./src/lib/security-headers";
import { sentryEnvironment } from "./src/lib/sentry";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Metadata goes in <head> for every browser, never streamed into <body>. A share link's journey is
  // the one page whose metadata waits on the API (BIG-298), and Chrome reads a web app manifest link
  // only from <head>; every other page's metadata is static, so nothing else waits.
  htmlLimitedBots: /.*/,
  experimental: {
    // The browser keeps a visited page for 5 minutes (the length of getApplications's cacheLife
    // `stale`), so going back to it shows it at once instead of waiting on the server. Changes the job
    // seeker makes through a Server Action drop it sooner. Without this, a page that reads the session
    // is never reused (dynamic defaults to 0), and Home shows its skeleton on every visit.
    staleTimes: { dynamic: 300 },
  },
  async redirects() {
    return [
      // Share links made before BIG-197 pointed at /s/<id>; those already sent keep working.
      { source: "/s/:id", destination: "/journey/:id", permanent: true },
      // Home's old address (BIG-262), for bookmarks and old links. The query string, such as the
      // calendar's month and day, goes along. cspell:ignore dashboard
      { source: "/dashboard", destination: "/home", permanent: true },
    ];
  },
  async headers() {
    return [
      // Every response (BIG-19). Violations of the Content Security Policy are reported to Sentry.
      {
        source: "/:path*",
        headers: securityHeaders({
          dev: process.env.NODE_ENV === "development",
          sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
          sentryEnvironment: sentryEnvironment(process.env),
        }),
      },
      // A share link's pages (BIG-197) and its manifest (BIG-298): its id is half of what opens a journey, so no Referer carries
      // it to another site, and search engines don't index it. Listed last, so its Referrer-Policy
      // replaces the one above.
      {
        source: "/journey/:id/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  images: {
    // Google profile photos
    remotePatterns: [{ protocol: "https", hostname: "lh3.googleusercontent.com" }],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

function config(phase: string): NextConfig {
  // A Vercel Production build fails here, before deploying, when the environment has a gap.
  // Preview builds and builds elsewhere (CI, a laptop) don't have the secrets;
  // src/instrumentation.ts checks a production server at startup.
  if (phase === PHASE_PRODUCTION_BUILD && inProduction(process.env)) assertEnv(process.env);
  return nextConfig;
}

// Uploads source maps to Sentry when SENTRY_AUTH_TOKEN is set (Vercel builds), then deletes them
// so they are never served. A failed upload fails the build. The release is the git SHA
// (VERCEL_GIT_COMMIT_SHA), which the plugin reads on Vercel.
export default withSentryConfig(config, {
  org: "bigfoot-30",
  project: "bigfoot-frontend",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  sourcemaps: { deleteSourcemapsAfterUpload: true },
  telemetry: false,
});
