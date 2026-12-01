import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { Calendar } from "@/components/ui/calendar/calendar";

// A fixed "today", so the stories look the same whichever day they run.
const today = new Date(2026, 10, 18);

const meta = {
  component: Calendar,
  args: { mode: "single", today, defaultMonth: today, weekStartsOn: 1, onSelect: fn() },
} satisfies Meta<typeof Calendar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Selected: Story = { args: { selected: new Date(2026, 10, 24) } };

export const Hovered: Story = { parameters: { pseudo: { hover: true } } };

export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Wednesday, November 18, 2026/ }));
    await expect(canvas.getByRole("button", { name: /Wednesday, November 18, 2026/ })).toHaveFocus();
  },
};

export const Disabled: Story = { args: { disabled: { before: today } } };
