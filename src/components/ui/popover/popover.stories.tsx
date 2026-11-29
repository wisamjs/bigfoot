import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen } from "storybook/test";
import { Button } from "@/components/ui/button/button";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover/popover";

const meta = {
  component: Popover,
  args: { children: null },
  render: (args) => (
    <Popover {...args}>
      <PopoverTrigger asChild>
        <Button variant="secondary">What’s Waiting?</Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label="What’s Waiting?">
        <PopoverHeader>
          <PopoverTitle>Waiting</PopoverTitle>
          <PopoverDescription>An application with no interview booked yet.</PopoverDescription>
        </PopoverHeader>
      </PopoverContent>
    </Popover>
  ),
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

export const Open: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "What’s Waiting?" }));
    await expect(await screen.findByText("An application with no interview booked yet.")).toBeVisible();
  },
};

export const LongText: Story = {
  args: { defaultOpen: true },
  render: (args) => (
    <Popover {...args}>
      <PopoverTrigger asChild>
        <Button variant="secondary">What’s Waiting?</Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label="What’s Waiting?">
        <PopoverHeader>
          <PopoverTitle>Waiting on a reply from the company after the final round</PopoverTitle>
          <PopoverDescription>
            {"An application with no interview booked yet stays Waiting until you add one or mark it Done. ".repeat(3)}
          </PopoverDescription>
        </PopoverHeader>
      </PopoverContent>
    </Popover>
  ),
};
