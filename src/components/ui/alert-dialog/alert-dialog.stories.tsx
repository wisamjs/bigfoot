import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen } from "storybook/test";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogCloseButton,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog/alert-dialog";
import { Button } from "@/components/ui/button/button";

// Bigfoot's confirmations build on ConfirmDialog (confirm-dialog.stories.tsx); these show the primitives it uses.
const meta = {
  component: AlertDialog,
  render: (args) => (
    <AlertDialog {...args}>
      <AlertDialogTrigger asChild>
        <Button variant="danger">Delete application</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete application?</AlertDialogTitle>
          <AlertDialogCloseButton />
        </AlertDialogHeader>
        <div className="flex flex-col gap-4 pt-6">
          <AlertDialogDescription>Stripe, Designer will be deleted. This can’t be undone.</AlertDialogDescription>
          <AlertDialogFooter className="mt-2">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  ),
} satisfies Meta<typeof AlertDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

/** Open as an alert dialog, with focus inside and the page behind it inert. */
export const Open: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete application" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete application?" });
    await expect(dialog).toContainElement(document.activeElement as HTMLElement);
  },
};

/** Cancel closes it, and focus goes back to the button that opened it. */
export const Cancelled: Story = {
  play: async ({ canvas, userEvent }) => {
    const opener = canvas.getByRole("button", { name: "Delete application" });
    await userEvent.click(opener);
    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await expect(opener).toHaveFocus();
  },
};
