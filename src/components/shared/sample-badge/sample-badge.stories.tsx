import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { SampleBadge } from "@/components/shared/sample-badge/sample-badge";

const meta = {
  component: SampleBadge,
} satisfies Meta<typeof SampleBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const badge = canvas.getByText("Sample");
    await expect(badge).toBeVisible();
    // Named in text and in its title, never by colour alone.
    await expect(badge.closest("[title]")).toHaveAttribute("title", "Bigfoot added this to show how it works. Edit or delete it any time.");
  },
};

export const BesideACompany: Story = {
  render: () => (
    <p className="m-0 flex flex-wrap items-center gap-2 font-medium text-heading">
      Birch Labs <SampleBadge />
    </p>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Sample")).toBeVisible();
  },
};
