import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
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
  args: { user, current: "/home" },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof AppHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * On Home, with initials where Google has no photo, and Bigfoot beside the name: decorative,
 * so an empty alt. The Home pill is current (BIG-256); Bigfoot's link opens Home too.
 */
export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvasElement.querySelector('img[src*="bigfoot-welcome"]')).toHaveAttribute("alt", "");
    await expect(canvas.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByRole("link", { name: "Applications" })).not.toHaveAttribute("aria-current");
    await expect(canvas.getByRole("link", { name: "Bigfoot home" })).toHaveAttribute("href", "/home");
    await expect(canvas.getByRole("button", { name: "Account menu, Alex Morgan" })).toHaveTextContent("AM");
    // The + just before the avatar, and no dark mode toggle, which is in the avatar's menu
    // (BIG-271); the phone's menu isn't shown.
    await expectOneLine(canvasElement, [
      ["link", "Applications"],
      ["button", "Add"],
      ["button", "Account menu, Alex Morgan"],
    ]);
    await expect(canvas.queryByRole("button", { name: "Dark mode" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Add" })).toHaveTextContent("Add");
    await expect(canvas.queryByRole("button", { name: "Menu" })).not.toBeInTheDocument();
  },
};

/** On the Applications page (BIG-252): its pill is current. */
export const Applications: Story = {
  args: { current: "/applications" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Applications" })).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  },
};

/**
 * The + opened (BIG-271): Add Application and Add Interview, inside the header and the window;
 * under the + on a wide screen, above it on a phone.
 */
async function expectAddMenu(canvasElement: HTMLElement, opens: "below" | "above") {
  const header = canvasElement.querySelector("header")!;
  await userEvent.click(within(header).getByRole("button", { name: "Add" }));
  const menu = await within(header).findByRole("menu");
  const items = within(menu).getAllByRole("menuitem");
  await expect(items.map((item) => [item.textContent, item.getAttribute("href")])).toEqual([
    ["Add Application", "/applications/new"],
    ["Add Interview", "/interviews/new"],
  ]);
  const box = menu.getBoundingClientRect();
  const add = within(header).getByRole("button", { name: "Add" }).getBoundingClientRect();
  const doc = canvasElement.ownerDocument.documentElement;
  if (opens === "below") await expect(box.top).toBeGreaterThanOrEqual(add.bottom);
  else await expect(box.bottom).toBeLessThanOrEqual(add.top);
  await expect(box.left).toBeGreaterThanOrEqual(0);
  await expect(box.right).toBeLessThanOrEqual(doc.clientWidth);
  await expect(box.top).toBeGreaterThanOrEqual(0);
  await expect(box.bottom).toBeLessThanOrEqual(doc.clientHeight);
}

/** The + opened on a wide screen. */
export const AddOpen: Story = {
  play: async ({ canvasElement }) => {
    await expectAddMenu(canvasElement, "below");
  },
};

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

const PHONE = { globals: { viewport: { value: "phone", isRotated: false } } } satisfies Story;
const NARROW_PHONE = { globals: { viewport: { value: "mobile1", isRotated: false } } } satisfies Story;

/**
 * On a phone (BIG-262): only Bigfoot and the three-line menu, on one line with no sideways scroll.
 * No pills, no avatar, and no dark mode toggle, which is in the menu. The + (BIG-271) floats at the
 * screen's bottom right instead: a 56 px circle, 16 px in from each edge, with no visible label.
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
  await expect(header.queryByRole("button", { name: "Dark mode" })).not.toBeInTheDocument();
  const add = header.getByRole("button", { name: "Add" });
  await expect(getComputedStyle(add).position).toBe("fixed");
  const box = add.getBoundingClientRect();
  await expect(Number.parseFloat(getComputedStyle(add).borderRadius)).toBeGreaterThanOrEqual(box.width / 2);
  await expect([box.width, box.height]).toEqual([56, 56]);
  await expect([doc.clientWidth - box.right, doc.clientHeight - box.bottom]).toEqual([16, 16]);
  await expect(header.queryByRole("navigation")).not.toBeInTheDocument();
}

/**
 * The phone's menu, open (BIG-262): it takes over the whole screen, its top bar where the header's
 * was, with Bigfoot and Close where the three lines were. Then who is signed in, Home, Applications,
 * and Account as large rows with `current` marked, Dark mode with its switch (BIG-271), and Sign
 * out, each at least 44 px tall.
 */
async function expectPhoneMenu(canvasElement: HTMLElement, current: "Home" | "Applications" | null) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Menu" }));
  const menu = await screen.findByRole("dialog", { name: "Menu" });
  const doc = canvasElement.ownerDocument.documentElement;
  const box = menu.getBoundingClientRect();
  await expect([box.left, box.top, box.width, box.height]).toEqual([0, 0, doc.clientWidth, doc.clientHeight]);
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  await expect(within(menu).getByText("alex.morgan@example.com")).toBeVisible();
  await expect(within(menu).getByRole("link", { name: "Bigfoot home" })).toHaveAttribute("href", "/home");
  const dark = within(menu).getByRole("switch", { name: "Dark mode" });
  await expect(dark).toBeVisible();
  const close = within(menu).getByRole("button", { name: "Close menu" });
  const links = within(within(menu).getByRole("navigation", { name: "Signed in" })).getAllByRole("link");
  await expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["Home", "/home"],
    ["Applications", "/applications"],
    ["Account", "/account"],
  ]);
  await expect(links.filter((link) => link.getAttribute("aria-current") === "page").map((link) => link.textContent)).toEqual(
    current ? [current] : [],
  );
  const signOut = within(menu).getByRole("button", { name: "Sign out" });
  const targets = [close, ...links, dark.closest("label")!, signOut].map((target) => target.getBoundingClientRect());
  await expect(Math.min(...targets.map((target) => Math.min(target.width, target.height)))).toBeGreaterThanOrEqual(44);
  // Close sits where the three lines were.
  await expect(close.getBoundingClientRect().right).toBeGreaterThan(doc.clientWidth - 32);
  await userEvent.click(signOut);
  await expect(signOutAction).toHaveBeenCalled();
}

/** On a 375 px phone, on Home, in dark mode: Home is marked in the menu. */
export const Phone: Story = {
  ...PHONE,
  play: async ({ canvasElement }) => {
    await expectPhoneHeader(canvasElement);
    await expectPhoneMenu(canvasElement, "Home");
  },
};

/** The same in light mode. */
export const PhoneLight: Story = {
  ...PHONE,
  globals: { ...PHONE.globals, theme: "light" },
  play: Phone.play,
};

/** On the narrowest phone, 320 px, on the Applications page: Applications is marked in the menu. */
export const PhoneNarrow: Story = {
  ...NARROW_PHONE,
  args: { current: "/applications" },
  play: async ({ canvasElement }) => {
    await expectPhoneHeader(canvasElement);
    await expectPhoneMenu(canvasElement, "Applications");
  },
};

/** On the Account page, on a phone: Account is outside the nav, so neither page is marked. */
export const PhoneAccount: Story = {
  ...PHONE,
  args: { current: undefined },
  play: async ({ canvasElement }) => {
    await expectPhoneMenu(canvasElement, null);
  },
};

/**
 * The phone's menu by keyboard: Enter opens it with focus inside, Tab stays inside it, and Escape
 * closes it with focus back on the three lines.
 */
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

/** Following a link in the phone's menu closes it. */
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

/** The + opened on the narrowest phone, 320 px: the menu stays inside the window. */
export const PhoneAddOpen: Story = {
  ...NARROW_PHONE,
  play: async ({ canvasElement }) => {
    await expectAddMenu(canvasElement, "above");
  },
};

/** On an Add page on a phone: no floating +, as the form's sticky Save bar sits there. */
export const PhoneAddPage: Story = {
  ...PHONE,
  args: { onAddPage: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Add", hidden: true })).not.toBeVisible();
  },
};

/** The dark mode switch in the phone's menu turns dark mode on and off, and says which. */
export const PhoneDarkMode: Story = {
  ...PHONE,
  globals: { ...PHONE.globals, theme: "light" },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Menu" }));
    const menu = await screen.findByRole("dialog", { name: "Menu" });
    const dark = within(menu).getByRole("switch", { name: "Dark mode" });
    await expect(dark).not.toBeChecked();
    await userEvent.click(within(menu).getByText("Dark mode"));
    await waitFor(() => expect(dark).toBeChecked());
    await expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    await userEvent.click(dark);
    await waitFor(() => expect(dark).not.toBeChecked());
  },
};

/** A phone page's loading state: the +, and a shape where the menu goes. */
export const PhoneLoading: Story = { ...PHONE, args: { user: undefined } };

/** On the Account page, which isn't in the nav (it's in the avatar's menu): nothing is highlighted. */
export const Account: Story = {
  args: { current: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Bigfoot home" })).toHaveAttribute("href", "/home");
    await expect(canvas.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
    await expect(canvas.getByRole("link", { name: "Applications" })).not.toHaveAttribute("aria-current");
    await expect(canvas.queryByRole("link", { name: "Account" })).not.toBeInTheDocument();
  },
};

/**
 * The avatar's menu, open: who is signed in, Account, Dark mode (BIG-271), and Sign out, with no
 * pages (the pills name them). Dark mode switches the mode with the menu kept open; Sign out calls
 * its action.
 */
export const MenuOpen: Story = {
  globals: { theme: "light" },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Account menu, Alex Morgan" }));
    const menu = screen.getByRole("menu");
    await expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toEqual(["Account", "Sign out"]);
    // Dark mode (BIG-271): a checkbox item that keeps the menu open.
    const dark = within(menu).getByRole("menuitemcheckbox", { name: "Dark mode" });
    await expect(dark).toHaveAttribute("aria-checked", "false");
    await userEvent.click(dark);
    await expect(dark).toHaveAttribute("aria-checked", "true");
    await expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    await userEvent.click(dark);
    await expect(dark).toHaveAttribute("aria-checked", "false");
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
