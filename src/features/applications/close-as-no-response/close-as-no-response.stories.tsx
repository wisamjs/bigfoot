import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, screen, within } from "storybook/test";
import * as actions from "@/app/applications/actions";
import { kestrel } from "@/test/pages";
import { CloseAsNoResponse } from "@/features/applications/close-as-no-response/close-as-no-response";

// Close as No response, for a Ghosted application: it opens the Close dialog with No offer and the
// cause No response picked, and only the dialog's Close saves.

const meta = {
  component: CloseAsNoResponse,
  args: { app: kestrel },
} satisfies Meta<typeof CloseAsNoResponse>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Secondary: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Close as No response, Kestrel Freight" }));
    const dialog = await screen.findByRole("dialog");
    await expect(within(dialog).getByRole("radio", { name: "No offer" })).toBeChecked();
    await expect(within(dialog).getByRole("combobox", { name: "Cause" })).toHaveTextContent("No response");
    // Nothing is saved until the job seeker confirms.
    await expect(mocked(actions.updateApplicationAction)).not.toHaveBeenCalled();
  },
};

export const Small: Story = { args: { size: "sm" } };

export const Link: Story = { args: { variant: "link" } };
