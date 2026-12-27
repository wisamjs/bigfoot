import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { DESKTOP, NARROW } from "@/test/pages";
import { Hero } from "@/features/landing/hero/hero";

// The landing page's first screen. Today is fixed (src/test/pages.ts), so the preview's dates don't drift.

const meta = {
  component: Hero,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Hero>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {
  ...DESKTOP,
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: /Job hunting can feel like chasing Bigfoot/ })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Find your Bigfoot" })).toHaveAttribute("href", "/sign-up");
    await expect(canvas.getByRole("link", { name: "Try the Demo" })).toHaveAttribute("href", "/demo/home");
    await expect(canvasElement.querySelector('img[src*="bigfoot-welcome"]')).toBeVisible();
    await expect(canvasElement.querySelector('img[src*="bigfoot-peek-over"]')).toBeVisible();
  },
};

export const Phone: Story = {
  ...NARROW,
  play: async ({ canvas, canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
    // Bigfoot stands above the heading, so he's the first thing a job seeker sees.
    const art = canvasElement.querySelector('img[src*="bigfoot-welcome"]')!.getBoundingClientRect();
    const heading = canvas.getByRole("heading", { level: 1 }).getBoundingClientRect();
    await expect(art.bottom).toBeLessThanOrEqual(heading.top);
    // Find your Bigfoot, then Try the Demo below it, each as wide as the column.
    const find = canvas.getByRole("link", { name: "Find your Bigfoot" }).getBoundingClientRect();
    const demo = canvas.getByRole("link", { name: "Try the Demo" }).getBoundingClientRect();
    await expect(demo.top).toBeGreaterThan(find.bottom);
    await expect(demo.width).toBe(find.width);
  },
};
