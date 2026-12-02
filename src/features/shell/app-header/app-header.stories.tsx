import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { signOutAction } from "@/app/actions";
import type { CurrentUser } from "@/lib/current-user";
import { AppHeader } from "@/features/shell/app-header/app-header";

// The header of signed-in pages under 1024 px; from 1024 px the sidebar takes its place
// (app-sidebar.stories.tsx). Sign out is mocked (src/app/__mocks__/actions.ts).
const user: CurrentUser = {
  id: "u1",
  name: "Alex Morgan",
  firstName: "Alex",
  email: "alex.morgan@example.com",
  image: null,
};

const meta = {
  component: AppHeader,
  args: { user, current: "/home" },
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "phone", isRotated: false } },
} satisfies Meta<typeof AppHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

const PHONE = { globals: { viewport: { value: "phone", isRotated: false } } } satisfies Story;
const NARROW_PHONE = { globals: { viewport: { value: "mobile1", isRotated: false } } } satisfies Story;
const NARROW_WIDE = { globals: { viewport: { value: "narrowWide", isRotated: false } } } satisfies Story;
const BELOW_SIDEBAR = { globals: { viewport: { value: "belowSidebar", isRotated: false } } } satisfies Story;
const SIDEBAR = { globals: { viewport: { value: "sidebar", isRotated: false } } } satisfies Story;

/** The header's controls, left to right, each ending before the next begins and inside the bar. */
async function expectOneLine(canvasElement: HTMLElement, controls: [role: "link" | "button", name: string][]) {
  const header = canvasElement.querySelector("header")!;
  const bar = header.getBoundingClientRect();
  const boxes = controls.map(([role, name]) => within(header).getByRole(role, { name }).getBoundingClientRect());
  const misplaced = controls.filter((_, index) => {
    const box = boxes[index];
    const start = index === 0 ? bar.left : boxes[index - 1].right;
    return box.left < start || box.right > bar.right || box.top < bar.top || box.bottom > bar.bottom;
  });
  await expect(misplaced).toEqual([]);
}

/**
 * Under 1024 px: only Bigfoot and the three-line menu, on one line with no sideways scroll.
 * No pills, no avatar, and no dark mode toggle, which is in the menu. The + floats at the
 * screen's bottom right instead: a 56 px circle, 16 px in from each edge.
 */
async function expectPhoneHeader(canvasElement: HTMLElement) {
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  await expectOneLine(canvasElement, [
    ["link", "Bigfoot home"],
    ["button", "Menu"],
  ]);
  const header = within(canvasElement.querySelector("header")!);
  await expect(header.getAllByRole("link")).toHaveLength(1);
  await expect(header.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Menu", "Add"]);
  await expect(header.queryByRole("navigation")).not.toBeInTheDocument();
  const add = header.getByRole("button", { name: "Add" });
  await expect(getComputedStyle(add).position).toBe("fixed");
  const box = add.getBoundingClientRect();
  await expect(Number.parseFloat(getComputedStyle(add).borderRadius)).toBeGreaterThanOrEqual(box.width / 2);
  await expect([box.width, box.height]).toEqual([56, 56]);
  await expect([doc.clientWidth - box.right, doc.clientHeight - box.bottom]).toEqual([16, 16]);
}

/**
 * The phone's menu, open: it takes over the whole screen, `current` is marked, and each row is at
 * least 44 px tall.
 */
async function expectPhoneMenu(
  canvasElement: HTMLElement,
  current: "Home" | "Reports" | "Postings" | "Applications" | "Interviews" | null,
) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Menu" }));
  const menu = await screen.findByRole("dialog", { name: "Menu" });
  const doc = canvasElement.ownerDocument.documentElement;
  const box = menu.getBoundingClientRect();
  await expect([box.left, box.top, box.width, box.height]).toEqual([0, 0, doc.clientWidth, doc.clientHeight]);
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  await expect(within(menu).getByText("alex.morgan@example.com")).toBeVisible();
  await expect(within(menu).getByRole("link", { name: "Bigfoot home" })).toHaveAttribute("href", "/home");
  const dark = within(menu).getByRole("button", { name: "Dark mode" });
  await expect(dark).toBeVisible();
  const close = within(menu).getByRole("button", { name: "Close menu" });
  const nav = within(menu).getByRole("navigation", { name: "Signed in" });
  await expect(
    within(nav)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent),
  ).toEqual(["Overview", "Your search"]);
  const links = within(nav).getAllByRole("link");
  await expect(
    links.map(
      (link) =>
        link
          .querySelector("svg")
          ?.getAttribute("class")
          ?.match(/lucide-(house|chart-column|bookmark|briefcase|calendar)\b/)?.[1] ?? null,
    ),
  ).toEqual(["house", "chart-column", "bookmark", "briefcase", "calendar", null]);
  await expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["Home", "/home"],
    ["Reports", "/reports"],
    ["Postings", "/postings"],
    ["Applications", "/applications"],
    ["Interviews", "/interviews"],
    ["Account", "/account"],
  ]);
  await expect(links.filter((link) => link.getAttribute("aria-current") === "page").map((link) => link.textContent)).toEqual(
    current ? [current] : [],
  );
  const signOut = within(menu).getByRole("button", { name: "Sign out" });
  const targets = [close, ...links, dark, signOut].map((target) => target.getBoundingClientRect());
  await expect(Math.min(...targets.map((target) => Math.min(target.width, target.height)))).toBeGreaterThanOrEqual(44);
  // Close sits where the three lines were.
  await expect(close.getBoundingClientRect().right).toBeGreaterThan(doc.clientWidth - 32);
  await userEvent.click(signOut);
  await expect(signOutAction).toHaveBeenCalled();
}

export const Phone: Story = {
  ...PHONE,
  play: async ({ canvasElement }) => {
    await expectPhoneHeader(canvasElement);
    await expectPhoneMenu(canvasElement, "Home");
  },
};

export const PhoneLight: Story = {
  ...PHONE,
  globals: { ...PHONE.globals, theme: "light" },
  play: Phone.play,
};

export const PhoneNarrow: Story = {
  ...NARROW_PHONE,
  args: { current: "/applications" },
  play: async ({ canvasElement }) => {
    await expectPhoneHeader(canvasElement);
    await expectPhoneMenu(canvasElement, "Applications");
  },
};

export const PhonePostings: Story = {
  ...PHONE,
  args: { current: "/postings" },
  play: async ({ canvasElement }) => {
    await expectPhoneMenu(canvasElement, "Postings");
  },
};

export const PhoneAccount: Story = {
  ...PHONE,
  args: { current: undefined },
  play: async ({ canvasElement }) => {
    await expectPhoneMenu(canvasElement, null);
  },
};

export const PhoneByKeyboard: Story = {
  ...PHONE,
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Menu" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const menu = await screen.findByRole("dialog", { name: "Menu" });
    await expect(menu).toContainElement(menu.ownerDocument.activeElement as HTMLElement);
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await expect(menu).toContainElement(menu.ownerDocument.activeElement as HTMLElement);
    await userEvent.keyboard("{Escape}");
    await expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await expect(trigger).toHaveFocus();
  },
};

export const PhoneLinkCloses: Story = {
  ...PHONE,
  args: { current: "/applications" },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Menu" }));
    const menu = await screen.findByRole("dialog", { name: "Menu" });
    await userEvent.click(within(menu).getByRole("link", { name: "Home" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  },
};

export const PhoneAddOpen: Story = {
  ...NARROW_PHONE,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add" }));
    const drawer = await screen.findByRole("dialog", { name: "Add" });
    const links = within(drawer).getAllByRole("link");
    await expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Add application", "/applications/new"],
      ["Save posting", "/applications/new?save=posting"],
      ["Add interview", "/interviews/new"],
    ]);
    await expect(Math.min(...links.map((link) => link.getBoundingClientRect().height))).toBeGreaterThanOrEqual(64);
    const doc = canvasElement.ownerDocument.documentElement;
    await waitFor(() => expect(drawer.getBoundingClientRect().bottom).toBeLessThanOrEqual(doc.clientHeight + 0.5));
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const PhoneAddPage: Story = {
  ...PHONE,
  args: { onAddPage: true },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Add" })).not.toBeInTheDocument();
  },
};

export const PhoneDarkMode: Story = {
  ...PHONE,
  globals: { ...PHONE.globals, theme: "light" },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Menu" }));
    const menu = await screen.findByRole("dialog", { name: "Menu" });
    const dark = within(menu).getByRole("button", { name: "Dark mode" });
    await expect(dark).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(dark);
    await waitFor(() => expect(dark).toHaveAttribute("aria-pressed", "true"));
    await expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    await userEvent.click(dark);
    await waitFor(() => expect(dark).toHaveAttribute("aria-pressed", "false"));
  },
};

export const PhoneLoading: Story = { ...PHONE, args: { user: undefined } };

export const NarrowWide: Story = {
  ...NARROW_WIDE,
  play: async ({ canvasElement }) => {
    await expectPhoneHeader(canvasElement);
    await expectPhoneMenu(canvasElement, "Home");
  },
};

export const BelowSidebar: Story = { ...BELOW_SIDEBAR, play: NarrowWide.play };

export const BelowSidebarLight: Story = { ...BELOW_SIDEBAR, globals: { ...BELOW_SIDEBAR.globals, theme: "light" }, play: NarrowWide.play };

export const AtSidebarWidth: Story = {
  ...SIDEBAR,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("header")!.checkVisibility()).toBe(false);
  },
};
