import * as Sentry from "@sentry/nextjs";
import { assertEnv, mustCheckEnv } from "@/lib/env";
import { sentryOptions } from "@/lib/sentry";

/**
 * A production server refuses to start with a gap in its environment. `next dev` skips the check
 * (.env.local supplies the values, and smoke and a11y run without Google credentials), and so do
 * Vercel Preview deployments, which have no secrets of their own.
 */
export function register() {
  if (mustCheckEnv(process.env)) assertEnv(process.env);
  Sentry.init({ ...sentryOptions(), integrations: [Sentry.serveTunnelIntegration()] });
}

/** Errors from Server Components, route handlers, Server Actions and the proxy. */
export const onRequestError = Sentry.captureRequestError;
