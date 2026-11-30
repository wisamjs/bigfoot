import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, waitFor } from "storybook/test";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip/tooltip";

// A light tooltip (tooltips-popovers.md) that opens on hover, focus, and a tap.

const TEXT = "Technical screen · Technical · Wed, Nov 25 · 2:00 PM";

const meta = {
  component: Tooltip,
  args: { children: null },
  render: (args) => (
    <Tooltip {...args}>
      <TooltipTrigger className="rounded-control text-sm font-medium text-heading">Technical screen</TooltipTrigger>
      <TooltipContent align="start">{TEXT}</TooltipContent>
    </Tooltip>
  ),
  decorators: [(Story) => <div className="p-10">{Story()}</div>],
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

/** At rest: only the words it explains. */
export const Closed: Story = {
  play: async () => {
    await expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  },
};

/** Hovered with a mouse. */
export const Hover: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByRole("button", { name: "Technical screen" }));
    await expect(await screen.findByRole("tooltip")).toHaveTextContent(TEXT);
  },
};

/** Reached with the keyboard. */
export const Focus: Story = {
  play: async ({ userEvent }) => {
    await userEvent.tab();
    await expect(await screen.findByRole("tooltip")).toHaveTextContent(TEXT);
  },
};

/** A tap opens it, and a second tap closes it: phones have no hover. */
export const Tap: Story = {
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "Technical screen" });
    await userEvent.pointer({ keys: "[TouchA]", target: trigger });
    await expect(await screen.findByRole("tooltip")).toHaveTextContent(TEXT);
    await userEvent.pointer({ keys: "[TouchA]", target: trigger });
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
  },
};

/** Several lines, one per interview, within its narrow width. */
export const LongText: Story = {
  args: { defaultOpen: true },
  render: (args) => (
    <Tooltip {...args}>
      <TooltipTrigger className="rounded-control text-sm font-medium text-heading">Technical screen</TooltipTrigger>
      <TooltipContent align="start">{`${TEXT}\nHiring manager · Behavioural · Fri, Nov 27 · 10:00 AM\nPanel with the platform team and two staff engineers · Technical · Date TBD`}</TooltipContent>
    </Tooltip>
  ),
};
