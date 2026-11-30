import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Button } from "@/components/ui/button/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible/collapsible";

// A trigger that shows and hides a region, as a completed interview's notes fold on a phone.

const meta = {
  component: Collapsible,
  args: { children: null },
  render: (args) => (
    <Collapsible {...args} className="flex max-w-md flex-col items-start gap-3 type-body text-heading">
      <p className="m-0">It went well: we talked through the design of the booking flow.</p>
      <CollapsibleContent className="flex flex-col gap-3">
        <p className="m-0">They asked how I would test it, and about a time I disagreed with a designer.</p>
      </CollapsibleContent>
      <CollapsibleTrigger asChild>
        <Button variant="link" className="text-sm">
          Show all notes
        </Button>
      </CollapsibleTrigger>
    </Collapsible>
  ),
} satisfies Meta<typeof Collapsible>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Folded: the region is out of the page, and the trigger says so. */
export const Closed: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Show all notes" })).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.queryByText(/They asked/)).not.toBeInTheDocument();
  },
};

/** Opened by the trigger. */
export const Open: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show all notes" }));
    await expect(canvas.getByRole("button", { name: "Show all notes" })).toHaveAttribute("aria-expanded", "true");
    await expect(canvas.getByText(/They asked/)).toBeVisible();
  },
};
