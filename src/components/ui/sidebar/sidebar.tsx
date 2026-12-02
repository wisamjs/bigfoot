/**
 * shadcn/ui Sidebar, restyled with Candy tokens (sidebars.md) and cut to a fixed column: no collapsing
 * rail, and nothing under 1024 px, where the header's menu has its links instead of shadcn's Sheet.
 */

import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "cn";

/** The column: 248 px, the window's height, kept in place while the page scrolls, scrolling on its own when too short. */
function Sidebar({ className, asChild = false, ...props }: ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div";
  return (
    <Comp
      data-slot="sidebar"
      className={cn(
        "sticky top-0 flex h-dvh w-62 shrink-0 flex-col gap-5 self-start overflow-y-auto border-r border-line bg-card px-3.5 py-5 max-lg:hidden",
        className,
      )}
      {...props}
    />
  );
}

function SidebarHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sidebar-header" className={cn("flex flex-col gap-5", className)} {...props} />;
}

function SidebarContent({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sidebar-content" className={cn("flex flex-col gap-5", className)} {...props} />;
}

/** Pinned to the column's foot, under a line. */
function SidebarFooter({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sidebar-footer" className={cn("mt-auto border-t border-line px-2 pt-3", className)} {...props} />;
}

function SidebarGroup({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sidebar-group" className={cn("flex flex-col", className)} {...props} />;
}

/** A group's name, small and uppercase; `asChild` makes it a heading. */
function SidebarGroupLabel({ className, asChild = false, ...props }: ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div";
  return <Comp data-slot="sidebar-group-label" className={cn("m-0 px-3 pb-1.5 type-eyebrow text-body", className)} {...props} />;
}

function SidebarMenu({ className, ...props }: ComponentProps<"ul">) {
  return <ul data-slot="sidebar-menu" className={cn("m-0 flex list-none flex-col gap-0.5 p-0", className)} {...props} />;
}

function SidebarMenuItem({ className, ...props }: ComponentProps<"li">) {
  return <li data-slot="sidebar-menu-item" className={className} {...props} />;
}

/**
 * A row with its 18 px icon. The current page's, `aria-current="page"`, has the strong card and a
 * brand line down its left. `asChild` styles its one child instead, such as a Next.js <Link>.
 */
function SidebarMenuButton({ className, asChild = false, ...props }: ComponentProps<"button"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="sidebar-menu-button"
      className={cn(
        "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-control border-l-3 border-transparent px-3 text-left font-medium text-body transition-colors hover:bg-card-strong hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand aria-[current=page]:border-brand aria-[current=page]:bg-card-strong aria-[current=page]:text-heading [&_svg]:size-4.5 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
};
