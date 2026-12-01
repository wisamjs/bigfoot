import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { signOutAction } from "@/app/actions";
import type { CurrentUser } from "@/lib/current-user";
import { AppHeader } from "@/features/shell/app-header/app-header";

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
    // The + Add sits just before the avatar (BIG-272); no dark mode toggle, which is in the avatar's
    // menu, and the phone's menu isn't shown.
    await expect(canvas.getByRole("button", { name: "Add" })).toHaveClass("btn-brand");
    await expect(canvas.queryByRole("button", { name: "Dark mode" })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: "Menu" })).not.toBeInTheDocument();
  },
};

/** The wide header's controls, left to right, on one line. */
const WIDE_LINE: [role: "link" | "button", name: string][] = [
  ["link", "Bigfoot home"],
  ["link", "Home"],
  ["link", "Postings"],
  ["link", "Applications"],
  ["link", "Interviews"],
  ["button", "Add"],
  ["button", "Account menu, Alex Morgan"],
];

const WIDE = { globals: { viewport: { value: "wide", isRotated: false } } } satisfies Story;
const NARROW_WIDE = { globals: { viewport: { value: "narrowWide", isRotated: false } } } satisfies Story;

/** At 1440 px (BIG-272): the pills, + Add, and the avatar on one line, with no sideways scroll. */
export const Wide: Story = {
  ...WIDE,
  play: async ({ canvasElement }) => {
    await expectOneLine(canvasElement, WIDE_LINE);
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

/** The same in light mode. */
export const WideLight: Story = { ...Wide, globals: { ...WIDE.globals, theme: "light" } };

/** At 640 px, the narrowest wide screen (BIG-272): still one line, with no sideways scroll. */
export const NarrowWide: Story = { ...NARROW_WIDE, play: Wide.play };

/** The same in light mode. */
export const NarrowWideLight: Story = { ...NarrowWide, globals: { ...NARROW_WIDE.globals, theme: "light" } };

/**
 * The + Add opened (BIG-272): a menu inside the header, so in the banner landmark, with Add
 * application, Save posting, and Add interview, each with its icon, the interview's application not yet chosen.
 */
export const AddOpen: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add" }));
    const menu = await screen.findByRole("menu");
    await expect(canvasElement.querySelector("header")).toContainElement(menu);
    const items = within(menu).getAllByRole("menuitem");
    await expect(items.map((item) => [item.textContent, item.getAttribute("href")])).toEqual([
      ["Add application", "/applications/new"],
      ["Save posting", "/applications/new?save=posting"],
      ["Add interview", "/interviews/new"],
    ]);
    await expect(items.map((item) => item.querySelectorAll("svg").length)).toEqual([1, 1, 1]);
  },
};

/** The + Add by keyboard: Enter opens it with focus on Add application, and Escape closes it. */
export const AddByKeyboard: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Add" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");
    await expect(within(menu).getByRole("menuitem", { name: "Add application" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    await expect(trigger).toHaveFocus();
  },
};

/** On the postings list or a posting page (BIG-305): its pill is current, between Home and Applications. */
export const Postings: Story = {
  args: { current: "/postings" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Postings" })).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByRole("link", { name: "Applications" })).not.toHaveAttribute("aria-current");
  },
};

/** On the applications page (BIG-252): its pill is current. */
export const Applications: Story = {
  args: { current: "/applications" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Applications" })).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  },
};

/** On the interviews page (BIG-308): its pill is current, after Applications. */
export const Interviews: Story = {
  args: { current: "/interviews" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Interviews" })).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByRole("link", { name: "Applications" })).not.toHaveAttribute("aria-current");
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
 * No pills, no avatar, and no dark mode toggle, which is in the menu (BIG-271). The + floats at the
 * screen's bottom right instead (BIG-271): a 56 px circle, 16 px in from each edge.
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
 * The phone's menu, open (BIG-262): it takes over the whole screen, its top bar where the header's
 * was, with Bigfoot and Close where the three lines were. Then who is signed in, Home, applications,
 * interviews (BIG-308), and Account as large rows with `current` marked, Dark mode (BIG-271), and Sign out, each at least
 * 44 px tall.
 */
async function expectPhoneMenu(canvasElement: HTMLElement, current: "Home" | "Postings" | "Applications" | "Interviews" | null) {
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
  const links = within(within(menu).getByRole("navigation", { name: "Signed in" })).getAllByRole("link");
  await expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["Home", "/home"],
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

/** On the narrowest phone, 320 px, on the applications page: applications is marked in the menu. */
export const PhoneNarrow: Story = {
  ...NARROW_PHONE,
  args: { current: "/applications" },
  play: async ({ canvasElement }) => {
    await expectPhoneHeader(canvasElement);
    await expectPhoneMenu(canvasElement, "Applications");
  },
};

/** On the postings list, on a 375 px phone (BIG-305): Postings is marked in the menu, between Home and Applications. */
export const PhonePostings: Story = {
  ...PHONE,
  args: { current: "/postings" },
  play: async ({ canvasElement }) => {
    await expectPhoneMenu(canvasElement, "Postings");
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

/**
 * The floating + opened (BIG-271), on the narrowest phone, 320 px: a bottom drawer (shadcn Drawer)
 * titled "Add", with Add application and Add interview as rows at least 64 px tall, inside the window.
 */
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

/** On an Add page on a phone: no floating +, as the form's sticky Save bar sits there (BIG-271). */
export const PhoneAddPage: Story = {
  ...PHONE,
  args: { onAddPage: true },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Add" })).not.toBeInTheDocument();
  },
};

/** Dark mode in the phone's menu (BIG-271): the toggle's moon or sun, pressed while dark. */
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
 * The avatar's menu, open: who is signed in, Account, Dark mode (BIG-272), and Sign out, with no
 * pages (the pills name them). Sign out calls its action.
 */
export const MenuOpen: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Account menu, Alex Morgan" }));
    const menu = screen.getByRole("menu");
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

/**
 * Dark mode in the avatar's menu (BIG-272): a `menuitemcheckbox` with the toggle's moon in light
 * mode and its sun in dark mode, checked while dark. Choosing it, by pointer or Enter, switches the
 * mode and keeps the menu open.
 */
export const MenuDarkMode: Story = {
  globals: { theme: "light" },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Account menu, Alex Morgan" }));
    const menu = screen.getByRole("menu");
    const dark = within(menu).getByRole("menuitemcheckbox", { name: "Dark mode" });
    const icon = () => [...dark.querySelectorAll("svg")].find((svg) => svg.checkVisibility())?.getAttribute("class");
    await expect(dark).toHaveAttribute("aria-checked", "false");
    await expect(icon()).toMatch(/lucide-moon/);
    await userEvent.click(dark);
    await waitFor(() => expect(dark).toHaveAttribute("aria-checked", "true"));
    await expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    await expect(icon()).toMatch(/lucide-sun/);
    await expect(screen.getByRole("menu")).toBeVisible();
    dark.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(dark).toHaveAttribute("aria-checked", "false"));
    await expect(screen.getByRole("menu")).toBeVisible();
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

/** A page's loading state: + Add, then a shape where the avatar goes. */
export const Loading: Story = {
  args: { user: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Add" })).toBeVisible();
  },
};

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
