import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { expect } from "storybook/test";
import { Input } from "@/components/ui/input/input";
import { Label } from "@/components/ui/label/label";

/** A labelled Input, as a form shows it. */
function Labelled(props: ComponentProps<typeof Input>) {
  return (
    <div className="max-w-sm">
      <Label htmlFor="company" className="mb-2">
        Company
      </Label>
      <Input id="company" {...props} />
    </div>
  );
}

const meta = {
  component: Labelled,
  args: { defaultValue: "Stripe" },
} satisfies Meta<typeof Labelled>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { args: { defaultValue: undefined, placeholder: "e.g. Stripe" } };

export const Hovered: Story = { parameters: { pseudo: { hover: true } } };

export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByLabelText("Company"));
    await expect(canvas.getByLabelText("Company")).toHaveFocus();
  },
};

export const Disabled: Story = { args: { disabled: true } };

export const Invalid: Story = { args: { "aria-invalid": true } };

export const Password: Story = { args: { type: "password", defaultValue: "maple-river-otter-42" } };

export const LongText: Story = {
  args: { defaultValue: "Stripe Payments Canada, Limited — Toronto office, Developer Experience and Infrastructure group" },
};
