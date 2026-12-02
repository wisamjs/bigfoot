import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { HeaderBar } from "@/features/shell/header-bar/header-bar";

const meta = {
  component: HeaderBar,
  args: {
    children: (
      <>
        <span className="font-bold text-heading">Bigfoot</span>
        <span className="ml-auto text-body">Menu</span>
      </>
    ),
  },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof HeaderBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("banner");
    await expect(bar).toHaveClass("sticky");
    // One 72 px line, whatever the page puts in it.
    await expect(bar.firstElementChild!.getBoundingClientRect().height).toBe(72);
    await expect(canvas.getByText("Menu")).toBeVisible();
  },
};

export const Phone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: Default.play,
};
