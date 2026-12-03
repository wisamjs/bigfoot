import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { SummaryLine } from "@/features/shell/summary-line/summary-line";

// The line under the applications page's heading: the counts that aren't zero.

const meta = {
  component: SummaryLine,
  args: {
    counts: [
      { id: "active", text: "12 Active" },
      { id: "offers", text: "1 Offer" },
      { id: "closed", text: "4 Closed" },
    ],
  },
} satisfies Meta<typeof SummaryLine>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AllCounts: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("12 Active · 1 Offer · 4 Closed");
  },
};

export const NoOffers: Story = {
  args: {
    counts: [
      { id: "active", text: "3 Active" },
      { id: "closed", text: "1 Closed" },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("3 Active · 1 Closed");
    await expect(canvasElement).not.toHaveTextContent("Offer");
  },
};

export const OnlyActive: Story = { args: { counts: [{ id: "active", text: "1 Active" }] } };

export const AllZero: Story = {
  args: { counts: [] },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toBeEmptyDOMElement();
  },
};

export const WithEnd: Story = {
  args: {
    counts: [
      { id: "active", text: "12 Active" },
      { id: "ghosted", text: "7 ghosted" },
    ],
    end: <a href="/reports">Reports</a>,
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("12 Active · 7 ghosted · Reports");
  },
};
