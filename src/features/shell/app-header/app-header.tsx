import { Skeleton } from "@/components/ui";
import { HeaderAccountMenu } from "@/features/shell/account-menu/account-menu";
import { FloatingAdd } from "@/features/shell/floating-add/floating-add";
import { HeaderBar } from "@/features/shell/header-bar/header-bar";
import type { CurrentPage } from "@/features/shell/nav/nav";
import { HeaderMark } from "@/features/shell/wordmark/wordmark";
import type { CurrentUser } from "@/lib/dal";

/**
 * The signed-in header under 1024 px, where the sidebar doesn't show: Bigfoot, the menu, and the
 * floating +. `onAddPage` leaves the + out on an Add page, where the form's sticky Save bar sits.
 * Without a user (a page's loading state) it has a shape where the menu goes.
 */
export function AppHeader({ user, current, onAddPage = false }: { user?: CurrentUser; current?: CurrentPage; onAddPage?: boolean }) {
  return (
    <HeaderBar className="lg:hidden">
      <HeaderMark home="/home" />
      {user ? <HeaderAccountMenu user={user} current={current} /> : <Skeleton className="ml-auto size-11 shrink-0 rounded-control" />}
      {!onAddPage && <FloatingAdd />}
    </HeaderBar>
  );
}
