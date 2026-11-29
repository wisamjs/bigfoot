import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { expect } from "storybook/test";
import { Label } from "@/components/ui/label/label";
import { Textarea } from "@/components/ui/textarea/textarea";

/** A labelled Textarea, as a form shows it. */
function Labelled(props: ComponentProps<typeof Textarea>) {
  return (
    <div className="max-w-sm">
      <Label htmlFor="outcome" className="mb-2">
        Outcome note
      </Label>
      <Textarea id="outcome" rows={2} className="max-h-60" {...props} />
    </div>
  );
}

const meta = {
  component: Labelled,
  args: { defaultValue: "They went with someone more senior." },
} satisfies Meta<typeof Labelled>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { args: { defaultValue: undefined, placeholder: "How it ended, in a line or two" } };

export const Hovered: Story = { parameters: { pseudo: { hover: true } } };

export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByLabelText("Outcome note"));
    await expect(canvas.getByLabelText("Outcome note")).toHaveFocus();
  },
};

export const Disabled: Story = { args: { disabled: true } };

export const Invalid: Story = { args: { "aria-invalid": true } };

/** It grows with its text up to the caller's max-h, then scrolls. */
export const LongText: Story = {
  args: {
    defaultValue:
      "They went with someone more senior. The recruiter said the panel liked the system design round, and to apply again in six months. The hiring manager offered to stay in touch and pass my name to another team that's hiring in the spring. I asked for written feedback and they said they'd send it by Friday.\n\nNext time: practise the behavioural questions out loud, and bring two questions about the team's on-call.",
  },
};
