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
    await expect(canvasElement.querySelector('img[src*="bigfoot-double-thumbs-up"]')).toBeVisible();
  },
};

export const Phone: Story = {
  ...NARROW,
  play: async ({ canvas, canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
    await expect(canvas.getByRole("link", { name: "Find your Bigfoot" }).getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  },
};
