import Link from "next/link";
import { Container, Skeleton } from "@/components/ui";
import { AccountMenu } from "@/features/shell/account-menu/account-menu";
import { FloatingAdd } from "@/features/shell/floating-add/floating-add";
import { HeaderAdd } from "@/features/shell/header-add/header-add";
import { ADDS, NAV_LINKS, type CurrentPage } from "@/features/shell/nav/nav";
import { PrefetchRoutes } from "@/features/shell/prefetch-routes/prefetch-routes";
import { Wordmark } from "@/features/shell/wordmark/wordmark";
import type { CurrentUser } from "@/lib/dal";

// The add pages' links wait inside the closed + menus, so no <Link> prefetches them until one
// opens. Prefetched with every signed-in page instead, as the Account page is (BIG-205).
const ADD_HREFS = ADDS.map((add) => add.href);

/**
 * Header for signed-in pages (BIG-173): Bigfoot, a link to Home at every width, then on wide screens
 * the top-level pages as pills, the "+ Add" menu (BIG-272), and the job seeker's avatar, which opens
 * the Account menu with Dark mode (BIG-272) and Sign out. On a phone (BIG-262) the pills, the + Add,
 * and the avatar give way to one menu, the three lines, which names the top-level pages, Account,
 * Dark mode (BIG-271), and Sign out (docs/guidelines/ux.md, Navigation 2), and the floating + adds
 * an application, a posting, or an interview (BIG-271, BIG-305). `onAddPage` leaves the floating + out on an Add page,
 * where the form's sticky Save bar sits. `current` marks its page, highlighted and
 * `aria-current="page"`, in the pills and the phone's menu. Without a user (a page's loading state)
 * it is the same header with a shape where the menu goes. A page not in the nav (Account) leaves
 * `current` out and marks nothing.
 */
export function AppHeader({ user, current, onAddPage = false }: { user?: CurrentUser; current?: CurrentPage; onAddPage?: boolean }) {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-card">
      <Container className="flex h-18 items-center gap-1 max-[359px]:px-3 sm:gap-3 lg:gap-8">
        <Link href="/home" aria-label="Bigfoot home" className="touch-target min-w-11 shrink-0 rounded-control">
          <Wordmark compact mark="bigfoot" />
        </Link>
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
      </Container>
    </header>
  );
}
