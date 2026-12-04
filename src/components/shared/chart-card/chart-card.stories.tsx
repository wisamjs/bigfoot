import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { ChartCard } from "@/components/shared/chart-card/chart-card";

// Reports' charts and the journey's Interviews each month and How far they've got sit in a ChartCard.

const meta = {
  component: ChartCard,
  args: {
    title: "Interviews each month",
    meta: "23 interviews with 12 companies since September",
    children: <div className="h-32 rounded-control bg-surface" />,
  },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof ChartCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "Interviews each month" })).toBeVisible();
  },
};

export const WithNote: Story = {
  args: { note: "Your busiest month was November, with 10 interviews." },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/busiest month/)).toBeVisible();
  },
};

export const WithEyebrow: Story = {
  args: { eyebrow: "Offer forecast", title: "Your 5 active processes give you about a 61% chance of an Offer" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Offer forecast")).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "Your 5 active processes give you about a 61% chance of an Offer" })).toBeVisible();
  },
};

export const Narrow: Story = { ...WithNote, globals: { viewport: { value: "mobile1", isRotated: false } } };
