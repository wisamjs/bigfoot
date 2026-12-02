import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { signOutAction } from "@/app/actions";
import type { CurrentUser } from "@/lib/current-user";
import { AppSidebar } from "@/features/shell/app-sidebar/app-sidebar";

// The sidebar of signed-in pages from 1024 px; under it the header takes its place
// (app-header.stories.tsx). Sign out is mocked (src/app/__mocks__/actions.ts).
const user: CurrentUser = {
  id: "u1",
  name: "Alex Morgan",
  firstName: "Alex",
  email: "alex.morgan@example.com",
  image: null,
};

const meta = {
  component: AppSidebar,
  args: { user, current: "/home" },
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "wide", isRotated: false } },
  decorators: [
    (Story) => (
      <div className="flex">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AppSidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every link in order with its icon, and only `current` marked. */
async function expectLinks(canvasElement: HTMLElement, current: "Home" | "Reports" | "Postings" | "Applications" | "Interviews" | null) {
  const nav = within(canvasElement).getByRole("navigation", { name: "Signed in" });
  const links = within(nav)
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-label") !== "Bigfoot home");
  await expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["Home", "/home"],
    ["Reports", "/reports"],
    ["Postings", "/postings"],
    ["Applications", "/applications"],
    ["Interviews", "/interviews"],
  ]);
  await expect(
    links.map(
      (link) =>
        link
          .querySelector("svg")
          ?.getAttribute("class")
          ?.match(/lucide-(house|chart-column|bookmark|briefcase|calendar)\b/)?.[1],
    ),
  ).toEqual(["house", "chart-column", "bookmark", "briefcase", "calendar"]);
  await expect(links.filter((link) => link.getAttribute("aria-current") === "page").map((link) => link.textContent)).toEqual(
    current ? [current] : [],
  );
  await expect(Math.min(...links.map((link) => link.getBoundingClientRect().height))).toBeGreaterThanOrEqual(44);
}

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const nav = canvas.getByRole("navigation", { name: "Signed in" });
    await expect(nav.getBoundingClientRect().width).toBe(248);
    await expect(canvas.getByRole("link", { name: "Bigfoot home" })).toHaveAttribute("href", "/home");
    await expect(canvas.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual(["Overview", "Your search"]);
    await expectLinks(canvasElement, "Home");
    const add = canvas.getByRole("button", { name: "Add" });
    await expect(add).toHaveClass("btn-brand");
    // Full width: the sidebar's 248 px, less its padding and its border.
    await expect(add.getBoundingClientRect().width).toBe(nav.clientWidth - 28);
    // + Add above the groups, the account menu pinned to the foot.
    const account = canvas.getByRole("button", { name: "Alex Morgan Account menu" });
    await expect(add.getBoundingClientRect().bottom).toBeLessThan(
      canvas.getByRole("heading", { name: "Overview" }).getBoundingClientRect().top,
    );
    await expect(nav.getBoundingClientRect().bottom - account.getBoundingClientRect().bottom).toBeLessThanOrEqual(24);
    // No counts beside the links.
    await expect(within(nav).queryByText(/^\d+$/)).not.toBeInTheDocument();
  },
};

export const Light: Story = { globals: { theme: "light" }, play: Default.play };

export const Dark: Story = { globals: { theme: "dark" }, play: Default.play };

export const AtSidebarWidth: Story = { globals: { viewport: { value: "sidebar", isRotated: false } }, play: Default.play };

export const Postings: Story = {
  args: { current: "/postings" },
  play: async ({ canvasElement }) => expectLinks(canvasElement, "Postings"),
};

export const Applications: Story = {
  args: { current: "/applications" },
  play: async ({ canvasElement }) => expectLinks(canvasElement, "Applications"),
};

export const Interviews: Story = {
  args: { current: "/interviews" },
  play: async ({ canvasElement }) => expectLinks(canvasElement, "Interviews"),
};

export const Account: Story = {
  args: { current: undefined },
  play: async ({ canvas, canvasElement }) => {
    await expectLinks(canvasElement, null);
    await expect(canvas.queryByRole("link", { name: "Account" })).not.toBeInTheDocument();
  },
};

export const Loading: Story = {
  args: { user: undefined },
  play: async ({ canvas, canvasElement }) => {
    await expectLinks(canvasElement, "Home");
    await expect(canvas.getByRole("button", { name: "Add" })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: /Account menu/ })).not.toBeInTheDocument();
  },
};

export const BelowSidebar: Story = {
  globals: { viewport: { value: "belowSidebar", isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="sidebar"]')!.checkVisibility()).toBe(false);
  },
};

export const ShortWindow: Story = {
  globals: { viewport: { value: "short", isRotated: false } },
  parameters: {
    viewport: { options: { short: { name: "Short laptop window", styles: { width: "1280px", height: "320px" }, type: "desktop" } } },
  },
  play: async ({ canvas }) => {
    const nav = canvas.getByRole("navigation", { name: "Signed in" });
    await expect(nav.scrollHeight).toBeGreaterThan(nav.clientHeight);
    await expect(getComputedStyle(nav).overflowY).toBe("auto");
    await expect(getComputedStyle(nav).position).toBe("sticky");
  },
};

export const AddOpen: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add" }));
    const menu = await screen.findByRole("menu");
    await expect(canvasElement.querySelector("nav")).toContainElement(menu);
    const items = within(menu).getAllByRole("menuitem");
    await expect(items.map((item) => [item.textContent, item.getAttribute("href")])).toEqual([
      ["Add application", "/applications/new"],
      ["Save posting", "/applications/new?save=posting"],
      ["Add interview", "/interviews/new"],
    ]);
  },
};

export const MenuOpen: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Alex Morgan Account menu" }));
    const menu = await screen.findByRole("menu");
    await expect([...menu.querySelectorAll('[role^="menuitem"]')].map((item) => [item.getAttribute("role"), item.textContent])).toEqual([
      ["menuitem", "Account"],
      ["menuitemcheckbox", "Dark mode"],
      ["menuitem", "Sign out"],
    ]);
    await expect(within(menu).getByText("alex.morgan@example.com")).toBeVisible();
    await expect(within(menu).getByRole("menuitem", { name: "Account" })).toHaveAttribute("href", "/account");
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Sign out" }));
    await expect(signOutAction).toHaveBeenCalled();
  },
};

export const MenuDarkMode: Story = {
  globals: { theme: "light" },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Alex Morgan Account menu" }));
    const menu = await screen.findByRole("menu");
    const dark = within(menu).getByRole("menuitemcheckbox", { name: "Dark mode" });
    const icon = () => [...dark.querySelectorAll("svg")].find((svg) => svg.checkVisibility())?.getAttribute("class");
    await expect(dark).toHaveAttribute("aria-checked", "false");
    await expect(icon()).toMatch(/lucide-moon/);
    await userEvent.click(dark);
    await waitFor(() => expect(dark).toHaveAttribute("aria-checked", "true"));
    await expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    await expect(icon()).toMatch(/lucide-sun/);
    await expect(screen.getByRole("menu")).toBeVisible();
  },
};

export const MenuByKeyboard: Story = {
  play: async ({ canvas }) => {
    canvas.getByRole("button", { name: "Alex Morgan Account menu" }).focus();
    await userEvent.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");
    await expect(within(menu).getAllByRole("menuitem")[0]).toHaveFocus();
  },
};

export const LongName: Story = {
  args: {
    user: {
      ...user,
      name: "Alexandra Morgan-Harrison Wellington",
      email: "alexandra.morgan-harrison.wellington@northern-lights-cooperative.example.com",
    },
  },
  play: async ({ canvas }) => {
    const nav = canvas.getByRole("navigation", { name: "Signed in" });
    await expect(nav.scrollWidth).toBeLessThanOrEqual(nav.clientWidth);
    await userEvent.click(canvas.getByRole("button", { name: /Account menu$/ }));
  },
};
