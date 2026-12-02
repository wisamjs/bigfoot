import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { NARROW } from "@/test/pages";
import { Features } from "@/features/landing/features/features";

// The landing page's features: each card leads with Bigfoot doing it.

const meta = {
  component: Features,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Features>;

export default meta;
type Story = StoryObj<typeof meta>;

const SPRITES = ["bigfoot-folder-hug", "bigfoot-clipboard-writing", "bigfoot-calendar-surprised", "bigfoot-family"];

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("heading", { name: "Your search in one place" })).toBeVisible();
    await expect(canvas.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Applications",
      "Interviews",
      "Interview calendar",
      "Share your journey",
    ]);
    await Promise.all(SPRITES.map((sprite) => expect(canvasElement.querySelector(`img[src*="${sprite}"]`)).toBeVisible()));
  },
};

export const Phone: Story = {
  ...NARROW,
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
    await Promise.all(SPRITES.map((sprite) => expect(canvasElement.querySelector(`img[src*="${sprite}"]`)).toBeVisible()));
  },
};
