import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn } from "storybook/test";
import { Checkbox } from "@/components/ui/checkbox/checkbox";
import { Label } from "@/components/ui/label/label";

type Props = { label: string; checked?: boolean; disabled?: boolean; onCheckedChange: (checked: boolean) => void };

/** A labelled checkbox that holds its value, as a form would; the 44px-tall label is its touch target. */
function Labelled({ label, checked: initial = false, disabled, onCheckedChange }: Props) {
  const [checked, setChecked] = useState(initial);
  return (
    <Label htmlFor="story-checkbox" className="inline-flex min-h-11 cursor-pointer items-center gap-2">
      <Checkbox
        id="story-checkbox"
        checked={checked}
        disabled={disabled}
        onCheckedChange={(next) => {
          setChecked(next === true);
          onCheckedChange(next === true);
        }}
      />
      {label}
    </Label>
  );
}

const meta = {
  component: Labelled,
  args: { label: "Date TBD", onCheckedChange: fn() },
} satisfies Meta<typeof Labelled>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unchecked: Story = {};

export const Checked: Story = { args: { checked: true } };

export const Hovered: Story = { parameters: { pseudo: { hover: true } } };

/** Reached with Tab; Space checks it and clicking the label unchecks it. */
export const Keyboard: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.tab();
    const box = canvas.getByRole("checkbox", { name: "Date TBD" });
    await expect(box).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(box).toBeChecked();
    await expect(args.onCheckedChange).toHaveBeenLastCalledWith(true);
    await userEvent.click(canvas.getByText("Date TBD"));
    await expect(box).not.toBeChecked();
  },
};

export const Disabled: Story = { args: { disabled: true } };

export const DisabledChecked: Story = { args: { disabled: true, checked: true } };

export const LongText: Story = {
  args: { label: "Postponed, with no new date yet" },
  decorators: [(Story) => <div className="max-w-48">{Story()}</div>],
};
