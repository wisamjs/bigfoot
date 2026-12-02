import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { NARROW } from "@/test/pages";
import { HeroPreview } from "@/features/landing/hero-preview/hero-preview";

// The landing page's picture of the applications list: sample applications dated from the stories'
// fixed today (src/test/pages.ts), and nothing in it a visitor can open.

const meta = {
  component: HeroPreview,
} satisfies Meta<typeof HeroPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("row").length).toBeGreaterThan(1);
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
  },
};

export const Phone: Story = {
  ...NARROW,
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
