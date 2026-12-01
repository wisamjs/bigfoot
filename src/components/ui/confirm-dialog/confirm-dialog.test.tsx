import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "@/components/ui/confirm-dialog/confirm-dialog";
import type { SaveResult } from "@/hooks/use-save-status";

// What ConfirmDialog does itself. The focus trap and the page behind it going inert come from
// Radix AlertDialog and InertOutside; `npm run a11y` checks them in Chrome.

function renderConfirm({
  action = vi.fn<() => Promise<SaveResult>>().mockResolvedValue({ ok: true }),
  onDone = vi.fn(),
  onClose = vi.fn(),
}: {
  action?: () => Promise<SaveResult>;
  onDone?: () => void;
  onClose?: () => void;
} = {}) {
  render(
    <ConfirmDialog
      open
      onClose={onClose}
      title="Delete application?"
      actionLabel="Delete"
      pendingLabel="Deleting…"
      action={action}
      onDone={onDone}
    >
      Stripe, Designer will be deleted. This can’t be undone.
    </ConfirmDialog>,
  );
  return { action, onDone, onClose, dialog: screen.getByRole("alertdialog", { name: "Delete application?" }) };
}

describe("ConfirmDialog", () => {
  it("opens as an alert dialog named by its title and described by its message, with Cancel focused", async () => {
    const { dialog } = renderConfirm();
    expect(dialog).toHaveAccessibleDescription("Stripe, Designer will be deleted. This can’t be undone.");
    await waitFor(() => expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus());
  });

  it("stays open on a click on the backdrop", async () => {
    const { onClose } = renderConfirm();
    // eslint-disable-next-line testing-library/no-node-access -- the backdrop has no role or text to query by.
    const backdrop = document.querySelector<HTMLElement>("[data-slot=alert-dialog-overlay]");
    expect(backdrop).toBeInTheDocument();
    await userEvent.click(backdrop as HTMLElement);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toBeVisible();
  });

  it.each([
    ["Cancel", () => userEvent.click(screen.getByRole("button", { name: "Cancel" }))],
    ["the close button", () => userEvent.click(screen.getByRole("button", { name: "Close" }))],
    ["Escape", () => userEvent.keyboard("{Escape}")],
  ])("asks to close from %s, without running the action", async (_, close) => {
    const { action, onClose } = renderConfirm();
    await close();
    expect(onClose).toHaveBeenCalledOnce();
    expect(action).not.toHaveBeenCalled();
  });

  it("runs the action, says so and disables the danger button meanwhile, then hands back to the page", async () => {
    let finish: (result: SaveResult) => void = () => {};
    const action = vi.fn(() => new Promise<SaveResult>((resolve) => (finish = resolve)));
    const { onDone, onClose } = renderConfirm({ action });

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("button", { name: "Deleting…" })).toBeDisabled();
    expect(screen.getByRole("alertdialog")).toBeVisible();

    finish({ ok: true });
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(onClose).not.toHaveBeenCalled();
  });

  it("stays open and shows the error under the message when the action fails", async () => {
    const { onDone } = renderConfirm({ action: vi.fn().mockResolvedValue({ ok: false, error: "The application was not deleted." }) });
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The application was not deleted.");
    expect(screen.getByRole("alertdialog")).toBeVisible();
    expect(await screen.findByRole("button", { name: "Delete" })).toBeEnabled();
    expect(onDone).not.toHaveBeenCalled();
  });
});
