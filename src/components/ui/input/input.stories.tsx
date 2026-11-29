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

/** The placeholder in the body colour. */
export const Empty: Story = { args: { defaultValue: undefined, placeholder: "e.g. Stripe" } };

/** Brand-subtle border under the pointer. */
export const Hovered: Story = { parameters: { pseudo: { hover: true } } };

/** Brand border and ring. */
export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByLabelText("Company"));
    await expect(canvas.getByLabelText("Company")).toHaveFocus();
  },
};

/** Faded, and refuses typing. */
export const Disabled: Story = { args: { disabled: true } };

/** Danger border; Field puts the error under it. */
export const Invalid: Story = { args: { "aria-invalid": true } };

/** A password field, as the passcode and salary are. */
export const Password: Story = { args: { type: "password", defaultValue: "maple-river-otter-42" } };

/** Long text scrolls inside the field; the field never widens. */
export const LongText: Story = {
  args: { defaultValue: "Stripe Payments Canada, Limited — Toronto office, Developer Experience and Infrastructure group" },
};
