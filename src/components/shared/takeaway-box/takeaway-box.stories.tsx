import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { TakeawayBox } from "@/components/shared/takeaway-box/takeaway-box";

const meta = {
  component: TakeawayBox,
  args: { source: "From your last Hiring manager · Lumen Bio", children: "Lead with the decision, then the trade-off." },
  // A list item, on a card, as the prep notes card and Reports show it.
  decorators: [
    (Story) => (
      <ul className="m-0 flex max-w-md list-none flex-col gap-3 rounded-card bg-card p-5">
        <Story />
      </ul>
    ),
  ],
} satisfies Meta<typeof TakeawayBox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("listitem")).toHaveTextContent(/Lumen Bio.*Lead with the decision/);
  },
};

export const Long: Story = {
  args: {
    children:
      "Draw the system before talking through it, then name the riskiest part and what you would measure to know it worked, before anyone asks.",
  },
};
