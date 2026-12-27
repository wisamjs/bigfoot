"use client";

import type { ReactNode } from "react";
import { usePrefetchRoutes } from "@/hooks/use-prefetch-routes";
import { useAppHref } from "@/components/shared";
import { AppFooter } from "@/features/shell/app-footer/app-footer";
import { AppHeader } from "@/features/shell/app-header/app-header";
import { AppSidebar } from "@/features/shell/app-sidebar/app-sidebar";
import { ADDS, type CurrentPage } from "@/features/shell/nav/nav";
import type { CurrentUser } from "@/lib/dal";

// The add pages' and Account's links wait inside closed menus, so no <Link> prefetches them until
// one opens. Prefetched with every signed-in page instead, they show at once from their kept reads.
const MENU_HREFS = [...ADDS.map((add) => add.href), "/account"];

export type ShellProps = {
  /** Without one, the page's loading state: shapes where the job seeker's avatar and menu go. */
  user?: CurrentUser;
  /** The top-level page marked in the sidebar and the header's menu. */
  current?: CurrentPage;
  /** On an Add page the form's sticky Save bar sits where the floating + would. */
  onAddPage?: boolean;
};

/**
 * Every signed-in page's frame: the sidebar from 1024 px, the header below it, and the page's
 * `children` (its <main>) over the footer in the column beside the sidebar.
 */
export function AppShell({ user, current, onAddPage, children }: ShellProps & { children: ReactNode }) {
  const appHref = useAppHref();
  usePrefetchRoutes(MENU_HREFS.map(appHref));
  return (
    <div className="flex min-h-dvh">
      <AppSidebar user={user} current={current} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader user={user} current={current} onAddPage={onAddPage} />
        <div className="flex-1">{children}</div>
        <AppFooter />
      </div>
    </div>
  );
}
