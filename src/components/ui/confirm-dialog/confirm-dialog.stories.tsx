import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen, waitFor } from "storybook/test";
import { ConfirmDialog } from "@/components/ui/confirm-dialog/confirm-dialog";
import type { SaveResult } from "@/hooks/use-save-status";

const meta = {
  component: ConfirmDialog,
  args: {
    open: true,
    onClose: fn(),
    onDone: fn(),
    title: "Delete application?",
    actionLabel: "Delete",
    pendingLabel: "Deleting…",
    action: fn(async (): Promise<SaveResult> => ({ ok: true })),
    children: (
      <>
        <span className="font-medium text-heading">Stripe, Designer</span> will be deleted. This can’t be undone.
      </>
    ),
  },
} satisfies Meta<typeof ConfirmDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {
  play: async () => {
    await screen.findByRole("alertdialog", { name: "Delete application?" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus());
  },
};

export const InProgress: Story = {
  args: { action: fn((): Promise<SaveResult> => new Promise(() => {})) },
  play: async ({ userEvent }) => {
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await expect(await screen.findByRole("button", { name: "Deleting…" })).toBeDisabled();
  },
};

export const Failed: Story = {
  args: { action: fn(async (): Promise<SaveResult> => ({ ok: false, error: "The application was not deleted. Try again." })) },
  play: async ({ args, userEvent }) => {
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await expect(await screen.findByRole("alert")).toHaveTextContent("The application was not deleted. Try again.");
    await expect(screen.getByRole("alertdialog")).toBeVisible();
    await expect(args.onDone).not.toHaveBeenCalled();
  },
};

export const LongText: Story = {
  args: {
    title: "Delete Northern Lights Software Engineering Co-operative of British Columbia?",
    children:
      "Northern Lights Software Engineering Co-operative of British Columbia, Senior Staff Platform Engineer will be deleted. This can’t be undone.",
  },
};
