import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { AddMenu } from "@/features/shell/add-menu/add-menu";

// The sidebar's + Add, alone, at the sidebar's width; app-sidebar.stories.tsx shows it in the sidebar.

const meta = {
  component: AddMenu,
  decorators: [
    (Story) => (
      <div className="w-55">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AddMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const add = canvas.getByRole("button", { name: "Add" });
    await expect(add).toHaveClass("btn-brand");
    await expect(add).toHaveAttribute("aria-haspopup", "menu");
    await expect(add.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await expect(add.getBoundingClientRect().width).toBe(220);
  },
};

export const Open: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add" }));
    const menu = await screen.findByRole("menu");
    const items = within(menu).getAllByRole("menuitem");
    await expect(items.map((item) => [item.textContent, item.getAttribute("href")])).toEqual([
      ["Add application", "/applications/new"],
      ["Save posting", "/applications/new?save=posting"],
      ["Add interview", "/interviews/new"],
    ]);
    await expect(items.map((item) => item.querySelector("svg")?.checkVisibility())).toEqual([true, true, true]);
  },
};

export const PickByKeyboard: Story = {
  parameters: { nextjs: { appDirectory: true } },
  play: async ({ canvas }) => {
    const add = canvas.getByRole("button", { name: "Add" });
    add.focus();
    await userEvent.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");
    await waitFor(() => expect(within(menu).getByRole("menuitem", { name: "Add application" })).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await expect(add).toHaveFocus();
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    await expect(add).toHaveFocus();
  },
};
