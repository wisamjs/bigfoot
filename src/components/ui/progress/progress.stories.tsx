import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Progress } from "@/components/ui/progress/progress";

const meta = {
  component: Progress,
  args: { value: 3, max: 5, "aria-label": "3 of 5 sent this week" },
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof Progress>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PartFilled: Story = {
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("progressbar", { name: "3 of 5 sent this week" });
    await expect(bar).toHaveAttribute("aria-valuenow", "3");
    await expect(bar).toHaveAttribute("aria-valuemax", "5");
  },
};

export const PastMax: Story = {
  args: { value: 7, "aria-label": "7 of 5 sent this week" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "5");
  },
};

export const Empty: Story = { args: { value: 0, "aria-label": "0 of 5 sent this week" } };
