import Link from "next/link";
import { Skeleton } from "@/components/ui";
import { AccountMenu } from "@/features/shell/account-menu/account-menu";
import { FloatingAdd } from "@/features/shell/floating-add/floating-add";
import { HeaderAdd } from "@/features/shell/header-add/header-add";
import { HeaderBar } from "@/features/shell/header-bar/header-bar";
import { ADDS, NAV_LINKS, type CurrentPage } from "@/features/shell/nav/nav";
import { PrefetchRoutes } from "@/features/shell/prefetch-routes/prefetch-routes";
import { HeaderMark } from "@/features/shell/wordmark/wordmark";
import type { CurrentUser } from "@/lib/dal";

// The add pages' links wait inside the closed + menus, so no <Link> prefetches them until one
// opens. Prefetched with every signed-in page instead, as the Account page is.
const ADD_HREFS = ADDS.map((add) => add.href);

/**
 * `onAddPage` leaves the floating + out on an Add page, where the form's sticky Save bar sits.
 * Without a user (a page's loading state) it is the same header with a shape where the menu goes.
 */
export function AppHeader({ user, current, onAddPage = false }: { user?: CurrentUser; current?: CurrentPage; onAddPage?: boolean }) {
  return (
    <HeaderBar>
      <HeaderMark home="/home" />
      <nav aria-label="Signed in" className="min-w-0 flex-1 max-sm:hidden">
        <ul className="m-0 flex list-none items-center gap-1 p-0">
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={link.href === current ? "page" : undefined}
                className="touch-target rounded-control px-2 py-2.5 font-medium text-body transition-colors hover:bg-card-strong hover:text-heading aria-[current=page]:bg-card-strong aria-[current=page]:font-semibold aria-[current=page]:text-heading md:px-3 lg:px-3.5"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <PrefetchRoutes hrefs={ADD_HREFS} />
      <HeaderAdd />
      {user ? (
        <AccountMenu user={user} current={current} />
      ) : (
        <Skeleton className="size-10 shrink-0 rounded-full max-sm:ml-auto max-sm:rounded-control" />
      )}
      {!onAddPage && <FloatingAdd />}
    </HeaderBar>
  );
}
