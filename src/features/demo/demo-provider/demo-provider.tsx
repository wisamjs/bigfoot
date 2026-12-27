"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { BasePathProvider } from "@/components/shared";
import { AppModeProvider, type DemoControls } from "@/features/shell";
import { demoActions } from "@/features/demo/demo-actions/demo-actions";
import { downloadDemo } from "@/features/demo/demo-download/demo-download";
import { ResetDemoDialog } from "@/features/demo/reset-demo-dialog/reset-demo-dialog";
import { demoSnapshot, resetDemo, subscribeDemo, type DemoSnapshot } from "@/lib/demo-store";
import { DEMO_BASE } from "@/lib/routes";

/** A page that hasn't opened by then is given up on, so a delete still happens. */
const OPEN_WITHIN_MS = 3000;

/** The Demo's data, or null on the server and before hydration, when there is no local storage to read. */
export function useDemoSnapshot(): DemoSnapshot | null {
  return useSyncExternalStore(subscribeDemo, demoSnapshot, () => null);
}

/**
 * `router.push`, settling once the page it opens is open (or once the Demo is left, or after a few
 * seconds), as a Server Action's redirect lands before the page that called it re-renders.
 */
function useGo(): (href: string) => Promise<void> {
  const router = useRouter();
  const pathname = usePathname();
  const pendingRef = useRef<{ path: string; settle: () => void } | null>(null);
  useEffect(() => {
    if (pendingRef.current?.path === pathname) pendingRef.current.settle();
  }, [pathname]);
  // Leaving the Demo unmounts this before the new page's path is seen.
  useEffect(() => () => pendingRef.current?.settle(), []);
  return useCallback(
    (href: string) =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(() => settle(), OPEN_WITHIN_MS);
        const settle = () => {
          clearTimeout(timer);
          pendingRef.current = null;
          resolve();
        };
        pendingRef.current = { path: href.split(/[?#]/, 1)[0], settle };
        router.push(href);
      }),
    [router],
  );
}

/**
 * The Demo (GLOSSARY.md, docs/adr/0015) for the pages under it: its actions in place of the Server
 * Actions, every signed-in link under /demo, and Reset Demo's question.
 */
export function DemoProvider({ children }: { children: ReactNode }) {
  const go = useGo();
  const actions = useMemo(() => demoActions(go), [go]);
  const [resetting, setResetting] = useState(false);
  const persistent = useDemoSnapshot()?.persistent ?? true;
  const demo = useMemo<DemoControls>(() => ({ requestReset: () => setResetting(true), download: downloadDemo, persistent }), [persistent]);
  return (
    <BasePathProvider base={DEMO_BASE}>
      <AppModeProvider actions={actions} demo={demo}>
        {children}
        <ResetDemoDialog open={resetting} onClose={() => setResetting(false)} onReset={() => resetDemo()} />
      </AppModeProvider>
    </BasePathProvider>
  );
}
