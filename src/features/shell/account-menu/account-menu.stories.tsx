import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen, waitFor, within } from "storybook/test";
import { signOutAction } from "@/app/actions";
import type { CurrentUser } from "@/lib/current-user";
import { AccountMenu, HeaderAccountMenu } from "@/features/shell/account-menu/account-menu";
import { AppModeProvider, SERVER_ACTIONS } from "@/features/shell/app-mode/app-mode";
import { BasePathProvider } from "@/components/shared";

// Sign out is mocked (src/app/__mocks__/actions.ts).
const user: CurrentUser = {
  id: "u1",
  name: "Alex Morgan",
  firstName: "Alex",
  email: "alex.morgan@example.com",
  image: null,
};

const meta = {
  component: AccountMenu,
  args: { user },
  decorators: [
    (Story) => (
      <div className="flex min-h-96 w-64 flex-col justify-end">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AccountMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Alex Morgan Account menu" });
    await expect(trigger).toBeVisible();
    await expect(trigger.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  },
};

export const Open: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Alex Morgan Account menu" }));
    const menu = await screen.findByRole("menu");
    await expect(within(menu).getByText("alex.morgan@example.com")).toBeVisible();
    await expect(within(menu).getByRole("menuitem", { name: "Account" })).toHaveAttribute("href", "/account");
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Sign out" }));
    await waitFor(() => expect(signOutAction).toHaveBeenCalled());
  },
};

export const LongName: Story = {
  args: { user: { ...user, name: "Alexandra Morgan-Whitfield de la Cruz" } },
  play: async ({ canvas }) => {
    // The name is cut short at the sidebar's width rather than widening it.
    const name = canvas.getByText("Alexandra Morgan-Whitfield de la Cruz");
    await expect(name).toHaveClass("truncate");
    await expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
  },
};

export const Hovered: Story = {
  parameters: { pseudo: { hover: true } },
};

export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Alex Morgan Account menu" })).toHaveFocus();
  },
};

export const InTheHeader: Story = {
  render: (args) => <HeaderAccountMenu user={args.user} current="/applications" />,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Menu" }));
    const menu = await screen.findByRole("dialog", { name: "Menu" });
    await expect(within(menu).getByRole("link", { name: "Applications" })).toHaveAttribute("aria-current", "page");
    await expect(within(menu).getByRole("link", { name: "Account" })).toHaveAttribute("href", "/account");
    await expect(within(menu).getByRole("button", { name: "Sign out" })).toBeVisible();
  },
};

const requestReset = fn();
const leave = fn(async () => {});

export const InTheDemo: Story = {
  // Account under /demo, Reset Demo, and Leave the Demo in place of Sign out.
  args: { user: { id: "demo", name: "Robin Park", firstName: "Robin", email: "robin@example.com", image: null } },
  decorators: [
    (Story) => (
      <BasePathProvider base="/demo">
        <AppModeProvider actions={{ ...SERVER_ACTIONS, signOutAction: leave }} demo={{ requestReset, download: fn(), persistent: true }}>
          <Story />
        </AppModeProvider>
      </BasePathProvider>
    ),
  ],
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Robin Park Account menu" }));
    const menu = await screen.findByRole("menu");
    await expect(within(menu).getByRole("menuitem", { name: "Account" })).toHaveAttribute("href", "/demo/account");
    await expect(within(menu).queryByRole("menuitem", { name: "Sign out" })).not.toBeInTheDocument();
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Reset Demo" }));
    await expect(requestReset).toHaveBeenCalled();
    await userEvent.click(canvas.getByRole("button", { name: "Robin Park Account menu" }));
    await userEvent.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: "Leave the Demo" }));
    await waitFor(() => expect(leave).toHaveBeenCalled());
  },
};
