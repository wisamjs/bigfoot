import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, within } from "storybook/test";
import { signOutAction } from "@/app/actions";
import type { CurrentUser } from "@/lib/current-user";
import { AppHeader } from "./app-header";

// The header of signed-in pages. Sign out is mocked (src/app/__mocks__/actions.ts).
const user: CurrentUser = {
  id: "u1",
  name: "Alex Morgan",
  firstName: "Alex",
  email: "alex.morgan@example.com",
  image: null,
};

const meta = {
  component: AppHeader,
  args: { user, current: "/dashboard" },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof AppHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * On the dashboard, with initials where Google has no photo, and Bigfoot beside the name: decorative,
 * so an empty alt. The Dashboard pill is current (BIG-256); Bigfoot's link opens the Dashboard too.
 */
export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvasElement.querySelector('img[src*="bigfoot-welcome"]')).toHaveAttribute("alt", "");
    await expect(canvas.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByRole("link", { name: "Applications" })).not.toHaveAttribute("aria-current");
    await expect(canvas.getByRole("link", { name: "Bigfoot dashboard" })).toHaveAttribute("href", "/dashboard");
    await expect(canvas.getByRole("button", { name: "Account menu, Alex Morgan" })).toHaveTextContent("AM");
    // The dark mode toggle sits just before the avatar (BIG-251).
    await expect(canvas.getByRole("button", { name: "Dark mode" })).toBeVisible();
  },
};

/** On the Applications page (BIG-252): its pill is current. */
export const Applications: Story = {
  args: { current: "/applications" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Applications" })).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  },
};

/** The header's controls, left to right, each ending before the next begins and inside the bar. */
async function expectOneLine(canvasElement: HTMLElement, names: string[]) {
  const header = canvasElement.querySelector("header")!;
  const bar = header.getBoundingClientRect();
  const boxes = names.map((name) =>
    within(header)
      .getByRole(name.startsWith("Account menu") ? "button" : "link", { name })
      .getBoundingClientRect(),
  );
  const misplaced = names.filter((_, index) => {
    const box = boxes[index];
    const start = index === 0 ? bar.left : boxes[index - 1].right;
    return box.left < start || box.right > bar.right || box.top < bar.top || box.bottom > bar.bottom;
  });
  await expect(misplaced).toEqual([]);
}

/**
 * On a 320 px phone, on the Applications page, where its pill is at its widest (BIG-256): Bigfoot,
 * both pills, and the avatar fit on one line. The dark mode toggle has no room, so it waits in the
 * avatar's menu.
 */
export const Phone: Story = {
  args: { current: "/applications" },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
    await expectOneLine(canvasElement, ["Bigfoot dashboard", "Dashboard", "Applications", "Account menu, Alex Morgan"]);
    await expect(canvas.queryByRole("button", { name: "Dark mode" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Account menu, Alex Morgan" }));
    await expect(within(screen.getByRole("menu")).getByRole("menuitemcheckbox", { name: "Dark mode" })).toBeVisible();
  },
};

/** The dark mode item in a phone's menu switches the mode, and stays open to show it (BIG-256). */
export const PhoneDarkMode: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    const html = canvasElement.ownerDocument.documentElement;
    const before = html.dataset.theme;
    await userEvent.click(canvas.getByRole("button", { name: "Account menu, Alex Morgan" }));
    const item = within(screen.getByRole("menu")).getByRole("menuitemcheckbox", { name: "Dark mode" });
    await expect(item).toHaveAttribute("aria-checked", String(before === "dark"));
    await userEvent.click(item);
    await expect(html.dataset.theme).toBe(before === "dark" ? "light" : "dark");
    await expect(item).toHaveAttribute("aria-checked", String(before !== "dark"));
    // Put the mode back, so the stories after this one open as they were.
    await userEvent.click(item);
    localStorage.removeItem("theme");
  },
};

/** On the Account page, which isn't in the nav (it's in the avatar's menu): nothing is highlighted. */
export const Account: Story = {
  args: { current: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Bigfoot dashboard" })).toHaveAttribute("href", "/dashboard");
    await expect(canvas.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
    await expect(canvas.getByRole("link", { name: "Applications" })).not.toHaveAttribute("aria-current");
    await expect(canvas.queryByRole("link", { name: "Account" })).not.toBeInTheDocument();
  },
};

/** The avatar's menu, open: who is signed in, Account and Sign out, and no dark mode item, as the header has the toggle. Sign out calls its action. */
export const MenuOpen: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Account menu, Alex Morgan" }));
    const menu = screen.getByRole("menu");
    await expect(within(menu).queryByRole("menuitemcheckbox")).not.toBeInTheDocument();
    await expect(within(menu).getByText("alex.morgan@example.com")).toBeVisible();
    await expect(within(menu).getByRole("menuitem", { name: "Account" })).toHaveAttribute("href", "/account");
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Sign out" }));
    await expect(signOutAction).toHaveBeenCalled();
  },
};

/** The menu opened from the keyboard: Enter opens it and focus moves into it. */
export const MenuByKeyboard: Story = {
  play: async ({ canvas }) => {
    canvas.getByRole("button", { name: "Account menu, Alex Morgan" }).focus();
    await userEvent.keyboard("{Enter}");
    const menu = screen.getByRole("menu");
    await expect(within(menu).getAllByRole("menuitem")[0]).toHaveFocus();
  },
};

/** A page's loading state: a shape where the avatar goes. */
export const Loading: Story = { args: { user: undefined } };

/** A long name and email wrap inside the open menu. */
export const LongText: Story = {
  args: {
    user: {
      ...user,
      name: "Alexandra Morgan-Harrison Wellington",
      email: "alexandra.morgan-harrison.wellington@northern-lights-cooperative.example.com",
    },
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Account menu/ }));
  },
};
