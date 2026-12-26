import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { NARROW } from "@/test/pages";
import { SignUpCall } from "@/features/landing/sign-up-call/sign-up-call";

// The landing page's last word before the footer.

const meta = {
  component: SignUpCall,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof SignUpCall>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("heading", { name: "Ready to find yours?" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Find your Bigfoot" })).toHaveAttribute("href", "/sign-up");
    await expect(canvas.getByRole("link", { name: "Try the Demo" })).toHaveAttribute("href", "/demo/home");
    await expect(canvasElement.querySelector('img[src*="bigfoot-double-thumbs-up"]')).toBeVisible();
  },
};

export const Phone: Story = {
  ...NARROW,
  play: async ({ canvas, canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
    const find = canvas.getByRole("link", { name: "Find your Bigfoot" }).getBoundingClientRect();
    const demo = canvas.getByRole("link", { name: "Try the Demo" }).getBoundingClientRect();
    await expect(find.height).toBeGreaterThanOrEqual(44);
    // Stacked, each as wide as the other.
    await expect(demo.top).toBeGreaterThan(find.bottom);
    await expect(demo.width).toBe(find.width);
  },
};
