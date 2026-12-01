import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { expectBigfootClear } from "@/test/art";
import { LinkGone } from "@/features/journey/link-gone/link-gone";

// A share link that no longer opens.

const meta = {
  component: LinkGone,
  args: { kind: "not_active" },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof LinkGone>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NotActive: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "This link isn’t active" })).toBeVisible();
    await expect(canvas.getByText("Ask the person who sent it for a new one.")).toBeVisible();
    await expectBigfootClear(canvasElement, "bigfoot-peek-over");
  },
};

export const Expired: Story = {
  args: { kind: "expired", sharedBy: "Wisam Zaghal" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "This link has expired" })).toBeVisible();
    await expect(canvas.getByText("Ask Wisam to renew it.")).toBeVisible();
  },
};

export const ExpiredNoName: Story = {
  args: { kind: "expired", sharedBy: null },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Ask the person who sent it to renew it.")).toBeVisible();
  },
};

export const ExpiredLight: Story = {
  args: { kind: "expired", sharedBy: "Wisam Zaghal" },
  globals: { theme: "light", viewport: { value: "desktop", isRotated: false } },
  play: async ({ canvasElement }) => {
    const art = canvasElement.querySelector('img[src*="bigfoot-peek-over"]');
    await expect(art).toHaveAttribute("alt", "");
    await expect(art).toBeVisible();
  },
};

export const NotActiveDesktop: Story = {
  globals: { viewport: { value: "desktop", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvasElement.querySelector('img[src*="bigfoot-peek-over"]')).toBeVisible();
    await expect(canvas.getByText("Ask the person who sent it for a new one.")).toBeVisible();
  },
};
