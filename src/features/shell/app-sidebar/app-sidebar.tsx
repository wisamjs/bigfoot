import { Link } from "@/components/shared";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  Skeleton,
} from "@/components/ui";
import { AccountMenu } from "@/features/shell/account-menu/account-menu";
import { AddMenu } from "@/features/shell/add-menu/add-menu";
import { NAV_SECTIONS, type CurrentPage } from "@/features/shell/nav/nav";
import { HeaderMark } from "@/features/shell/wordmark/wordmark";
import type { CurrentUser } from "@/lib/dal";

/**
 * The signed-in pages' sidebar from 1024 px: Bigfoot, + Add, the top-level pages under their groups,
 * `current` marked, and the job seeker's menu at its foot. Without a user (a page's loading state) it
 * has a shape where the avatar goes.
 */
export function AppSidebar({ user, current }: { user?: CurrentUser; current?: CurrentPage }) {
  return (
    <Sidebar asChild>
      <nav aria-label="Signed in">
        <SidebarHeader>
          <div className="px-2">
            <HeaderMark home="/home" />
          </div>
          <AddMenu />
        </SidebarHeader>
        <SidebarContent>
          {NAV_SECTIONS.map(({ group, links }) => (
            <SidebarGroup key={group}>
              <SidebarGroupLabel asChild>
                <h2>{group}</h2>
              </SidebarGroupLabel>
              <SidebarMenu>
                {links.map(({ href, label, Icon }) => (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton asChild>
                      <Link href={href} aria-current={href === current ? "page" : undefined}>
                        <Icon aria-hidden />
                        {label}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter>
          {user ? (
            <AccountMenu user={user} />
          ) : (
            <div className="flex min-h-11 items-center gap-2.5 p-1">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-28" />
            </div>
          )}
        </SidebarFooter>
      </nav>
    </Sidebar>
  );
}
