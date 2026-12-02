import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { AppFooter } from "@/features/shell/app-footer/app-footer";

const meta = {
  component: AppFooter,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof AppFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

async function expectLegalLinks(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await expect(canvas.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
  await expect(canvas.getByRole("link", { name: "Terms of Service" })).toHaveAttribute("href", "/terms");
  await expect(canvas.getByRole("link", { name: "Accessibility" })).toHaveAttribute("href", "/accessibility");
}

export const Default: Story = {
  play: ({ canvasElement }) => expectLegalLinks(canvasElement),
};

export const Phone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    await expectLegalLinks(canvasElement);
    // Under 1024 px the header's floating + sits over the page's foot, so the links leave it room.
    await expect(canvasElement.querySelector("footer")).toHaveClass("max-lg:pb-24");
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
