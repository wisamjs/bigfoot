"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useMemo, type ComponentProps, type ReactNode } from "react";
import { underBase } from "@/lib/routes";

// Features build signed-in addresses with src/lib/routes.ts. Under the Demo's base path the same
// links go to the Demo's twin of each page (docs/adr/0015), so nothing outside it needs to know.

const BasePathContext = createContext("");

/** Puts every signed-in link below it under `base`: the Demo's `/demo`. */
export function BasePathProvider({ base, children }: { base: string; children: ReactNode }) {
  return <BasePathContext value={base}>{children}</BasePathContext>;
}

/** Turns a signed-in page's address into this page's: under the Demo's base path in the Demo, as it is elsewhere. */
export function useAppHref(): (href: string) => string {
  const base = use(BasePathContext);
  return useCallback((href: string) => underBase(base, href), [base]);
}

/** Next.js's Link, with a signed-in page's address under the base path when there is one. */
export function Link({ href, ...props }: ComponentProps<typeof NextLink>) {
  const appHref = useAppHref();
  return <NextLink href={typeof href === "string" ? appHref(href) : href} {...props} />;
}

/** Next.js's router, with `push`, `replace`, and `prefetch` taking signed-in addresses as Link does. */
export function useAppRouter(): ReturnType<typeof useRouter> {
  const router = useRouter();
  const appHref = useAppHref();
  return useMemo(
    () => ({
      ...router,
      // Each passes on only what it was given, as a call without options makes no options.
      push: (href, ...options) => router.push(appHref(href), ...options),
      replace: (href, ...options) => router.replace(appHref(href), ...options),
      prefetch: (href, ...options) => router.prefetch(appHref(href), ...options),
    }),
    [router, appHref],
  );
}
