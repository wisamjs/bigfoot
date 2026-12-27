import { LogOut, UserRound } from "lucide-react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen, waitFor, within } from "storybook/test";
import { NAV_SECTIONS } from "@/features/shell/nav/nav";
import { PhoneMenu } from "@/features/shell/phone-menu/phone-menu";

const signOut = fn(async () => {});

const meta = {
  component: PhoneMenu,
  args: {
    who: { title: "Alex Morgan", detail: "alex.morgan@example.com" },
    sections: NAV_SECTIONS,
    current: "/home",
    links: [{ href: "/account", label: "Account", Icon: UserRound }],
    actions: [{ label: "Sign out", Icon: LogOut, run: signOut }],
    home: "/home",
    until: "lg",
  },
  globals: { viewport: { value: "phone", isRotated: false } },
  decorators: [
    (Story) => (
      <div className="flex">
        <Story />
      </div>
    ),
  ],
  beforeEach: () => signOut.mockClear(),
} satisfies Meta<typeof PhoneMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

async function open(canvasElement: HTMLElement, user: { click: (element: Element) => Promise<void> }) {
  await user.click(within(canvasElement).getByRole("button", { name: "Menu" }));
  return screen.findByRole("dialog", { name: "Menu" });
}

export const Closed: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Menu" })).toBeVisible();
  },
};

export const Open: Story = {
  play: async ({ canvasElement, userEvent }) => {
    const menu = await open(canvasElement, userEvent);
    await expect(within(menu).getByText("alex.morgan@example.com")).toBeVisible();
    const nav = within(menu).getByRole("navigation", { name: "Signed in" });
    await expect(within(nav).getByRole("heading", { name: "Overview" })).toBeVisible();
    await expect(within(nav).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    await expect(within(nav).getByRole("link", { name: "Account" })).toHaveAttribute("href", "/account");
    await expect(within(menu).getByRole("link", { name: "Bigfoot home" })).toHaveAttribute("href", "/home");
  },
};

export const SignOut: Story = {
  play: async ({ canvasElement, userEvent }) => {
    const menu = await open(canvasElement, userEvent);
    await userEvent.click(within(menu).getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(signOut).toHaveBeenCalled());
  },
};

export const DarkModeToggle: Story = {
  play: async ({ canvasElement, userEvent }) => {
    const menu = await open(canvasElement, userEvent);
    const dark = within(menu).getByRole("button", { name: "Dark mode" });
    const before = dark.getAttribute("aria-pressed");
    await userEvent.click(dark);
    await expect(dark).not.toHaveAttribute("aria-pressed", before);
    await userEvent.click(dark);
    await expect(dark).toHaveAttribute("aria-pressed", before);
  },
};

export const Closes: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const menu = await open(canvasElement, userEvent);
    await userEvent.click(within(menu).getByRole("button", { name: "Close menu" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Menu" })).not.toBeInTheDocument());
    await expect(canvas.getByRole("button", { name: "Menu" })).toHaveFocus();
  },
};

export const ForAViewer: Story = {
  args: {
    who: { title: "Shared by Alex Morgan" },
    sections: undefined,
    links: undefined,
    actions: undefined,
    home: undefined,
    until: "sm",
  },
  play: async ({ canvasElement, userEvent }) => {
    const menu = await open(canvasElement, userEvent);
    await expect(within(menu).queryByRole("navigation")).not.toBeInTheDocument();
    await expect(within(menu).queryByRole("link", { name: "Bigfoot home" })).not.toBeInTheDocument();
    await expect(within(menu).getByRole("button", { name: "Dark mode" })).toBeVisible();
  },
};

export const LongName: Story = {
  args: {
    who: { title: "Alexandra Morgan-Whitfield de la Cruz", detail: "alexandra.morgan-whitfield.delacruz@example-company.com" },
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement, userEvent }) => {
    const menu = await open(canvasElement, userEvent);
    await expect(within(menu).getByText(/alexandra\.morgan/)).toBeVisible();
    await expect(menu.scrollWidth).toBeLessThanOrEqual(menu.clientWidth);
  },
};
