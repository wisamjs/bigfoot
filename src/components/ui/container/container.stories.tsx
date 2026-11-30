import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Container } from "@/components/ui/container/container";
import { Card } from "@/components/ui/card/card";

const meta = {
  component: Container,
  parameters: { layout: "fullscreen" },
  args: {
    children: <Card className="p-6 text-sm">Content stays within 1152px, centred, with 24px either side.</Card>,
  },
} satisfies Meta<typeof Container>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LongText: Story = {
  args: {
    children: (
      <p className="m-0">
        {"Job hunting is chasing Bigfoot. Track every application, interview and follow-up in one place until you find yours. ".repeat(8)}
      </p>
    ),
  },
};
