import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen, waitFor, within } from "storybook/test";
import { ResetDemoDialog } from "@/features/demo/reset-demo-dialog/reset-demo-dialog";

// Reset Demo's question, from the Demo's banner and the avatar's menu.

const meta = {
  component: ResetDemoDialog,
  args: { open: true, onClose: fn(), onReset: fn() },
} satisfies Meta<typeof ResetDemoDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {
  play: async ({ args, userEvent }) => {
    const dialog = await screen.findByRole("alertdialog", { name: "Reset the Demo?" });
    await expect(dialog).toHaveTextContent("Your changes in the Demo will be replaced with fresh made-up data.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Reset Demo" }));
    await waitFor(() => expect(args.onReset).toHaveBeenCalled());
    await waitFor(() => expect(args.onClose).toHaveBeenCalled());
  },
};

export const Cancelled: Story = {
  play: async ({ args, userEvent }) => {
    const dialog = await screen.findByRole("alertdialog", { name: "Reset the Demo?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(args.onClose).toHaveBeenCalled());
    await expect(args.onReset).not.toHaveBeenCalled();
  },
};
