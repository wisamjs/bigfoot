import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Inbox } from "lucide-react";
import { expect } from "storybook/test";
import { Button } from "@/components/ui/button/button";
import { Card } from "@/components/ui/card/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty/empty";

// The frame of an empty state. Bigfoot's own draw it through EmptyState, which puts Bigfoot in the
// media; here an icon stands in.
const meta = {
  component: Empty,
  args: { size: "card", ruled: false },
  argTypes: {
    size: { control: "inline-radio", options: ["card", "page"] },
    ruled: { control: "inline-radio", options: [false, true, "narrow"] },
  },
  render: (args) => (
    <Card>
      <Empty {...args}>
        <EmptyMedia>
          <Inbox className="size-16 text-body" aria-hidden />
        </EmptyMedia>
        <EmptyHeader>
          <EmptyTitle asChild>
            <h2>Nothing here yet</h2>
          </EmptyTitle>
          <EmptyDescription>What this list is for, and how to fill it.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button>Add the first one</Button>
        </EmptyContent>
      </Empty>
    </Card>
  ),
} satisfies Meta<typeof Empty>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An empty list inside a card: the card title's type over body text. */
export const CardSize: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Nothing here yet" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Add the first one" })).toBeVisible();
  },
};

/** A page that is only the empty state: the page title's type over the lead. */
export const PageSize: Story = { args: { size: "page" } };

/** Ruled above, as under a card's heading. */
export const Ruled: Story = { args: { ruled: true } };
