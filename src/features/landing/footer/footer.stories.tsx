import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { NARROW } from "@/test/pages";
import { Footer } from "@/features/landing/footer/footer";

// The landing page's footer.

const meta = {
  component: Footer,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Footer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Bigfoot home" })).toHaveAttribute("href", "/#top");
    const company = within(canvas.getByRole("navigation", { name: "Company" }));
    await expect(company.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/privacy", "/terms", "/accessibility"]);
    await expect(canvas.getByRole("link", { name: "MIT License" })).toBeVisible();
  },
};

export const Phone: Story = {
  ...NARROW,
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
