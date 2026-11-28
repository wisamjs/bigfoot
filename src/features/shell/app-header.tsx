import Link from "next/link";
import { Container } from "@/components/ui/container";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountMenu } from "@/features/shell/account-menu";
import { ThemeToggle } from "@/features/shell/theme-toggle";
import { Wordmark } from "@/features/shell/wordmark";
import type { CurrentUser } from "@/lib/dal";

// Each top-level page is named in the header at every width (docs/guidelines/ux.md, Navigation 2):
// phone testers didn't think to tap Bigfoot to reach the Dashboard (BIG-256). Account is reached
// from the avatar's menu, not the nav (BIG-195). A phone has no room for both pills beside the dark
// mode toggle and the avatar, so there the toggle moves into the avatar's menu.
const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/applications", label: "Applications" },
] as const;

/** The signed-in pages the header can mark current: each pill's. */
type CurrentPage = (typeof links)[number]["href"];

/**
 * Header for signed-in pages (BIG-173): Bigfoot (also a link to the Dashboard), the top-level pages
 * as pills (Dashboard and Applications), the light and dark mode toggle, and the job seeker's avatar,
 * which opens the Account menu with Sign out. On a phone the toggle is in that menu instead.
 * `current` marks its pill, highlighted and `aria-current="page"`. Without a user (a page's loading
 * state) it is the same header with a shape where the avatar goes. A page not in the nav (Account)
 * leaves `current` out and marks nothing.
 */
export function AppHeader({ user, current }: { user?: CurrentUser; current?: CurrentPage }) {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-card">
      <Container className="flex h-[72px] items-center max-[359px]:px-3 sm:gap-8">
        <Link href="/dashboard" aria-label="Bigfoot dashboard" className="touch-target min-w-11 shrink-0 rounded-control">
          <Wordmark compact mark="bigfoot" />
        </Link>
        <nav aria-label="Signed in" className="min-w-0 flex-1">
          <ul className="m-0 flex list-none items-center p-0 sm:gap-1">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={link.href === current ? "page" : undefined}
                  className="touch-target rounded-control px-1.5 py-2.5 font-medium sm:px-3.5 text-body transition-colors hover:bg-card-strong hover:text-heading aria-[current=page]:bg-card-strong aria-[current=page]:font-semibold aria-[current=page]:text-heading"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <ThemeToggle className="max-sm:hidden" />
        {user ? <AccountMenu user={user} /> : <Skeleton className="size-10 shrink-0 rounded-full" />}
      </Container>
    </header>
  );
}
