import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, within } from "storybook/test";
import { HeaderAdd } from "@/features/shell/header-add/header-add";

// The wide screen's + Add (BIG-272), alone; app-header.stories.tsx shows it in the header.

const meta = {
  component: HeaderAdd,
  decorators: [
    (Story) => (
      <div className="flex justify-end">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof HeaderAdd>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Closed: a brand "+ Add ▾", named "Add", a 44 px touch target. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const add = canvas.getByRole("button", { name: "Add" });
    await expect(add).toHaveClass("btn-brand");
    await expect(add).toHaveAttribute("aria-haspopup", "menu");
    await expect(add.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  },
};

/** Open: Add application and Add interview, each with its icon and its page. */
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
