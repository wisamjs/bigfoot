import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import { Label } from "@/components/ui/label/label";
import { PasswordInput } from "@/components/ui/password-input/password-input";

function Labelled({ disabled = false }: { disabled?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="max-w-sm">
      <Label htmlFor="story-passcode" className="mb-2">
        Passcode
      </Label>
      <PasswordInput
        id="story-passcode"
        defaultValue="maple-river-otter-42"
        shown={shown}
        onShownChange={setShown}
        showLabel="Show passcode"
        disabled={disabled}
        className="font-mono"
      />
    </div>
  );
}

const meta = { component: Labelled } satisfies Meta<typeof Labelled>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Masked until the eye shows it, and says so while pressed. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByLabelText("Passcode");
    await expect(field).toHaveAttribute("type", "password");
    await userEvent.click(canvas.getByRole("button", { name: "Show passcode" }));
    await expect(field).toHaveAttribute("type", "text");
    await expect(canvas.getByRole("button", { name: "Show passcode" })).toHaveAttribute("aria-pressed", "true");
  },
};

/** Disabled (a locked share link): the field and its toggle both fade. */
export const Disabled: Story = { args: { disabled: true } };
