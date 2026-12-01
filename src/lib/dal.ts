import "server-only";
import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { toCurrentUser, type CurrentUser } from "@/lib/current-user";

export type { CurrentUser };

/**
 * Data Access Layer: the single place that reads the session.
 * Reads request cookies, so callers must render inside a <Suspense> boundary.
 */
export async function getCurrentUser(): Promise<CurrentUser> {
  const user = await findCurrentUser();
  if (!user) redirect("/");
  return user;
}

/** Like getCurrentUser, but returns null instead of redirecting (for Server Actions). */
export async function findCurrentUser(): Promise<CurrentUser | null> {
  // Private keeps the session out of server caches and runs at request time, so Auth.js's
  // crypto.getRandomValues() never meets prerender; the lifetime lets a prefetch carry the pages
  // that read the session, as long as the reads below it (docs/adr/0006).
  "use cache: private";
  cacheLife({ stale: 300 });
  return toCurrentUser(await auth());
}
