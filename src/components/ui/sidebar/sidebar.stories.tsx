import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Bookmark, House } from "lucide-react";
import { expect } from "storybook/test";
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
} from "@/components/ui/sidebar/sidebar";

// The primitive alone; app-sidebar.stories.tsx shows the signed-in pages' sidebar built on it.

const meta = {
  component: Sidebar,
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "wide", isRotated: false } },
  render: () => (
    <div className="flex">
      <Sidebar asChild>
        <nav aria-label="Example">
          <SidebarHeader>
            <span className="px-2 font-bold text-heading">Header</span>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel asChild>
                <h2>Group</h2>
              </SidebarGroupLabel>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <a href="#current" aria-current="page">
                      <House aria-hidden />
                      Current
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <a href="#other">
                      <Bookmark aria-hidden />
                      Other
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <span className="type-meta text-body">Footer</span>
          </SidebarFooter>
        </nav>
      </Sidebar>
    </div>
  ),
} satisfies Meta<typeof Sidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const nav = canvas.getByRole("navigation", { name: "Example" });
    await expect(nav.getBoundingClientRect().width).toBe(248);
    const current = canvas.getByRole("link", { name: "Current" });
    const other = canvas.getByRole("link", { name: "Other" });
    const style = (link: HTMLElement) => getComputedStyle(link);
    await expect(style(current).background).not.toBe(style(other).background);
    await expect(style(current).borderLeft).not.toBe(style(other).borderLeft);
    await expect(current.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  },
};

export const Light: Story = { globals: { theme: "light" }, play: Default.play };

export const BelowSidebar: Story = {
  globals: { viewport: { value: "belowSidebar", isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="sidebar"]')!.checkVisibility()).toBe(false);
  },
};
