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
    // The dark mode toggle sits just before the avatar (BIG-251), and the phone's menu isn't shown.
    await expect(canvas.getByRole("button", { name: "Dark mode" })).toBeVisible();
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
 * On a phone (BIG-262): only Bigfoot, the dark mode toggle, and the three-line menu, on one line with
 * no sideways scroll. No pills and no avatar.
 */
async function expectPhoneHeader(canvasElement: HTMLElement) {
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  await expectOneLine(canvasElement, [
    ["link", "Bigfoot home"],
    ["button", "Dark mode"],
    ["button", "Menu"],
  ]);
  const header = within(canvasElement.querySelector("header")!);
  await expect(header.getAllByRole("link")).toHaveLength(1);
  await expect(header.getAllByRole("button")).toHaveLength(2);
  await expect(header.queryByRole("navigation")).not.toBeInTheDocument();
}

/**
 * The phone's menu, open: who is signed in, then Home, Applications, Account, and Sign out after a
 * separator, each a 44 px touch target, with `current` marked. It opens in the top right, inside the
 * viewport.
 */
async function expectPhoneMenu(canvasElement: HTMLElement, current: "Home" | "Applications" | null) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Menu" }));
  const menu = await screen.findByRole("menu");
  await expect(within(menu).getByText("alex.morgan@example.com")).toBeVisible();
  const items = within(menu).getAllByRole("menuitem");
  await expect(items.map((item) => item.textContent)).toEqual(["Home", "Applications", "Account", "Sign out"]);
  await expect(items.map((item) => item.getAttribute("href"))).toEqual(["/home", "/applications", "/account", null]);
  await expect(items.filter((item) => item.getAttribute("aria-current") === "page").map((item) => item.textContent)).toEqual(
    current ? [current] : [],
  );
  await expect(Math.min(...items.map((item) => item.getBoundingClientRect().height))).toBeGreaterThanOrEqual(44);
  await expect(within(menu).getAllByRole("separator")).toHaveLength(2);
  const box = menu.getBoundingClientRect();
  const width = canvasElement.ownerDocument.documentElement.clientWidth;
  await expect(box.left).toBeGreaterThanOrEqual(0);
  await expect(box.right).toBeLessThanOrEqual(width);
  await expect(box.right).toBeGreaterThan(width - 32);
  await expect(box.top).toBeLessThan(90);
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

/** The phone's menu by keyboard: Enter opens it on Home, the arrow keys walk its items to Sign out, and Escape closes it. */
export const PhoneByKeyboard: Story = {
  ...PHONE,
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Menu" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const items = within(screen.getByRole("menu")).getAllByRole("menuitem");
    await expect(items[0]).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(items[1]).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect(items[3]).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    await expect(trigger).toHaveFocus();
  },
};

/** A phone page's loading state: a shape where the menu goes. */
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
 * The avatar's menu, open: who is signed in, Account and Sign out, with no pages (the pills name them)
 * and no dark mode item (the header has the toggle). Sign out calls its action.
 */
export const MenuOpen: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Account menu, Alex Morgan" }));
    const menu = screen.getByRole("menu");
    await expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Account", "Sign out"]);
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
