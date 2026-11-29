import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { SummaryLine } from "@/features/shell/summary-line/summary-line";

// The line under the applications page's heading: the counts that aren't zero.

const meta = {
  component: SummaryLine,
  args: {
    counts: [
      { id: "in-progress", text: "12 In progress" },
      { id: "offers", text: "1 Offer" },
      { id: "done", text: "4 Done" },
    ],
  },
} satisfies Meta<typeof SummaryLine>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every count above zero (BIG-252): In progress, Offers in the success colour, and Done. */
export const AllCounts: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("12 In progress · 1 Offer · 4 Done");
  },
};

/** No Offers: the count at zero is left out. */
export const NoOffers: Story = {
  args: {
    counts: [
      { id: "in-progress", text: "3 In progress" },
      { id: "done", text: "1 Done" },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("3 In progress · 1 Done");
    await expect(canvasElement).not.toHaveTextContent("Offer");
  },
};

/** Only applications In progress. */
export const OnlyInProgress: Story = { args: { counts: [{ id: "in-progress", text: "1 In progress" }] } };

/** Every count at zero: no line. */
export const AllZero: Story = {
  args: { counts: [] },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toBeEmptyDOMElement();
  },
};
