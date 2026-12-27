import { LogOut, UserRound } from "lucide-react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen, waitFor, within } from "storybook/test";
import { HeaderMenu, MenuDropdown } from "@/features/shell/header-menu/header-menu";

const lock = fn(async () => {});

const meta = {
  component: HeaderMenu,
  args: {
    label: "Menu for Alex Morgan",
    avatar: { name: "Alex Morgan" },
    who: { title: "Alex Morgan", detail: "alex.morgan@example.com" },
    links: [{ href: "/account", label: "Account", Icon: UserRound }],
    actions: [{ label: "Lock", Icon: LogOut, run: lock }],
  },
  decorators: [
    (Story) => (
      <div className="flex">
        <Story />
      </div>
    ),
  ],
  beforeEach: () => lock.mockClear(),
} satisfies Meta<typeof HeaderMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Menu for Alex Morgan" })).toBeVisible();
    // From 640 px the avatar opens the menu; the phone's three lines are hidden.
    await expect(canvas.queryByRole("button", { name: "Menu" })).not.toBeInTheDocument();
  },
};

export const Open: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Menu for Alex Morgan" }));
    const menu = await screen.findByRole("menu");
    await expect(within(menu).getByText("alex.morgan@example.com")).toBeVisible();
    await expect(within(menu).getByRole("menuitem", { name: "Account" })).toHaveAttribute("href", "/account");
    await expect(within(menu).getByRole("menuitemcheckbox", { name: "Dark mode" })).toBeVisible();
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Lock" }));
    await waitFor(() => expect(lock).toHaveBeenCalled());
  },
};

export const NoLinksOrAction: Story = {
  args: { links: undefined, actions: undefined, who: { title: "Shared by Alex Morgan" } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Menu for Alex Morgan" }));
    const menu = await screen.findByRole("menu");
    await expect(within(menu).queryAllByRole("menuitem")).toEqual([]);
    await expect(within(menu).getByRole("menuitemcheckbox", { name: "Dark mode" })).toBeVisible();
  },
};

export const LongName: Story = {
  args: {
    who: { title: "Alexandra Morgan-Whitfield de la Cruz", detail: "alexandra.morgan-whitfield.delacruz@example-company.com" },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Menu for Alex Morgan" }));
    const menu = await screen.findByRole("menu");
    // A long email wraps inside the menu rather than widening it.
    await expect(menu.scrollWidth).toBeLessThanOrEqual(menu.clientWidth);
  },
};

export const Hovered: Story = {
  parameters: { pseudo: { hover: true } },
};

export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Menu for Alex Morgan" })).toHaveFocus();
  },
};

export const Phone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Menu" }));
    const menu = await screen.findByRole("dialog", { name: "Menu" });
    await expect(within(menu).getByText("Alex Morgan")).toBeVisible();
    await expect(within(menu).getByRole("link", { name: "Account" })).toHaveAttribute("href", "/account");
  },
};

export const OpenAbove: Story = {
  render: (args) => (
    <div className="flex min-h-80 items-end">
      <MenuDropdown
        who={args.who}
        links={args.links}
        side="top"
        triggerClassName="rounded-control p-2 text-heading"
        trigger="Account menu"
      />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "Account menu" });
    await userEvent.click(trigger);
    const menu = await screen.findByRole("menu");
    // The sidebar's foot opens its menu above the trigger.
    await expect(menu.getBoundingClientRect().bottom).toBeLessThanOrEqual(trigger.getBoundingClientRect().top);
  },
};
