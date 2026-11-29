import Link from "next/link";
import { Container } from "@/components/ui/container";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountMenu } from "@/features/shell/account-menu";
import { FloatingAdd } from "@/features/shell/floating-add";
import { NAV_LINKS, type CurrentPage } from "@/features/shell/nav";
import { ThemeToggle } from "@/features/shell/theme-toggle";
import { Wordmark } from "@/features/shell/wordmark";
import type { CurrentUser } from "@/lib/dal";

/**
 * Header for signed-in pages (BIG-173): Bigfoot, a link to Home at every width, then on wide screens
 * the top-level pages as pills (Home and applications), the light and dark mode toggle, and the job
 * seeker's avatar, which opens the Account menu with Sign out. On a phone (BIG-262) the pills, the
 * toggle, and the avatar give way to one menu, the three lines, which names the top-level pages,
 * Account, Dark mode (BIG-271), and Sign out (docs/guidelines/ux.md, Navigation 2), and the
 * floating + adds an application or an interview (BIG-271). `onAddPage` leaves the + out on an Add
 * page, where the form's sticky Save bar sits. `current` marks its page, highlighted and
 * `aria-current="page"`, in the pills and the phone's menu. Without a user (a page's loading state)
 * it is the same header with a shape where the menu goes. A page not in the nav (Account) leaves
 * `current` out and marks nothing.
 */
export function AppHeader({ user, current, onAddPage = false }: { user?: CurrentUser; current?: CurrentPage; onAddPage?: boolean }) {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-card">
      <Container className="flex h-[72px] items-center gap-1 max-[359px]:px-3 sm:gap-8">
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
                  className="touch-target rounded-control px-3.5 py-2.5 font-medium text-body transition-colors hover:bg-card-strong hover:text-heading aria-[current=page]:bg-card-strong aria-[current=page]:font-semibold aria-[current=page]:text-heading"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {/* On a phone the toggle is in the three lines' menu (BIG-271). */}
        <ThemeToggle className="max-sm:hidden" />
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
