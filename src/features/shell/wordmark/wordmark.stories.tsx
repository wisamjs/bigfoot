import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { HeaderMark, Wordmark } from "@/features/shell/wordmark/wordmark";

const meta = {
  component: Wordmark,
} satisfies Meta<typeof Wordmark>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Footprint: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Bigfoot")).toBeVisible();
  },
};

export const WithBigfoot: Story = {
  args: { mark: "bigfoot" },
  play: Footprint.play,
};

export const CompactOnPhone: Story = {
  args: { compact: true, mark: "bigfoot" },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    // Below 768 px only the mark shows; the name stays for screen readers.
    await expect(canvas.getByText("Bigfoot")).toHaveClass("max-md:sr-only");
    await expect(canvas.getByText("Bigfoot").getBoundingClientRect().width).toBeLessThanOrEqual(1);
  },
};

export const HomeLink: Story = {
  render: () => <HeaderMark home="/home" />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Bigfoot home" })).toHaveAttribute("href", "/home");
  },
};

export const ForAViewer: Story = {
  render: () => <HeaderMark />,
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
    await expect(canvas.getByText("Bigfoot")).toBeInTheDocument();
  },
};
