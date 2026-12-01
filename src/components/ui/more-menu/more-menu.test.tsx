import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "@/components/ui/confirm-dialog/confirm-dialog";
import { MoreMenu, MoreMenuItem } from "@/components/ui/more-menu/more-menu";

function DeleteMenu({ onRename }: { onRename: () => void }) {
  const [deleting, setDeleting] = useState(false);
  return (
    <main>
      <MoreMenu label="More actions, Acme">
        <MoreMenuItem onSelect={onRename}>Rename</MoreMenuItem>
        <MoreMenuItem variant="destructive" opensDialog onSelect={() => setDeleting(true)}>
          Delete
        </MoreMenuItem>
      </MoreMenu>
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete Acme?"
        actionLabel="Delete"
        pendingLabel="Deleting…"
        action={async () => ({ ok: true })}
        onDone={() => setDeleting(false)}
      >
        Acme will be deleted.
      </ConfirmDialog>
    </main>
  );
}

describe("MoreMenu", () => {
  it("opens its items inside the landmark that holds ⋯", async () => {
    const onRename = vi.fn();
    render(<DeleteMenu onRename={onRename} />);
    await userEvent.click(screen.getByRole("button", { name: "More actions, Acme" }));
    expect(screen.getByRole("main")).toContainElement(screen.getByRole("menu"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
    expect(onRename).toHaveBeenCalledOnce();
  });

  it("returns focus to ⋯ when a dialog an item opened closes", async () => {
    render(<DeleteMenu onRename={() => {}} />);
    const more = screen.getByRole("button", { name: "More actions, Acme" });
    await userEvent.click(more);
    await userEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(more).toHaveFocus();
  });
});
