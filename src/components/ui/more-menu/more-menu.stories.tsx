import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { KeyRound, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { expect, fn, screen, waitFor } from "storybook/test";
import { ConfirmDialog } from "@/components/ui/confirm-dialog/confirm-dialog";
import { MoreMenu, MoreMenuItem } from "@/components/ui/more-menu/more-menu";

const meta = {
  component: MoreMenu,
  args: { label: "More actions, Acme", children: null },
} satisfies Meta<typeof MoreMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Opens ⋯ from the keyboard, as each story below does. */
async function openMenu({ canvas, userEvent }: Parameters<NonNullable<Story["play"]>>[0]) {
  canvas.getByRole("button", { name: "More actions, Acme" }).focus();
  await userEvent.keyboard("{Enter}");
  await screen.findByRole("menu");
}

export const Closed: Story = {
  args: {
    children: <MoreMenuItem>Rename</MoreMenuItem>,
  },
};

export const PlainItem: Story = {
  args: {
    children: (
      <MoreMenuItem onSelect={fn()}>
        <KeyRound aria-hidden />
        Change passcode
      </MoreMenuItem>
    ),
  },
  play: async (context) => {
    await openMenu(context);
    await expect(screen.getByRole("menuitem", { name: "Change passcode" })).toHaveFocus();
  },
};

export const DestructiveItem: Story = {
  args: {
    children: (
      <>
        <MoreMenuItem>
          <KeyRound aria-hidden />
          Change passcode
        </MoreMenuItem>
        <MoreMenuItem variant="destructive">
          <Trash2 aria-hidden />
          Delete application
        </MoreMenuItem>
      </>
    ),
  },
  play: async (context) => {
    await openMenu(context);
    await expect(screen.getByRole("menuitem", { name: "Delete application" })).toBeVisible();
  },
};

export const DisabledItem: Story = {
  args: {
    children: (
      <>
        <MoreMenuItem>
          <KeyRound aria-hidden />
          Change passcode
        </MoreMenuItem>
        <MoreMenuItem disabled>
          <RefreshCw aria-hidden />
          Renewing…
        </MoreMenuItem>
      </>
    ),
  },
  play: async (context) => {
    await openMenu(context);
    await expect(screen.getByRole("menuitem", { name: "Renewing…" })).toHaveAttribute("aria-disabled", "true");
  },
};

export const OpensDialog: Story = {
  render: function Render(args) {
    const [deleting, setDeleting] = useState(false);
    return (
      <>
        <MoreMenu {...args}>
          <MoreMenuItem variant="destructive" opensDialog onSelect={() => setDeleting(true)}>
            <Trash2 aria-hidden />
            Delete application
          </MoreMenuItem>
        </MoreMenu>
        <ConfirmDialog
          open={deleting}
          onClose={() => setDeleting(false)}
          title="Delete application?"
          actionLabel="Delete"
          pendingLabel="Deleting…"
          action={async () => ({ ok: true })}
          onDone={() => setDeleting(false)}
        >
          Acme, Designer will be deleted. This can’t be undone.
        </ConfirmDialog>
      </>
    );
  },
  play: async (context) => {
    const { canvas, userEvent } = context;
    await openMenu(context);
    await userEvent.click(screen.getByRole("menuitem", { name: "Delete application" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    await expect(canvas.getByRole("button", { name: "More actions, Acme" })).toHaveFocus();
  },
};
