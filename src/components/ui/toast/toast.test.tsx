import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Toast } from "@/components/ui/toast/toast";

// What Toast does itself. Sonner places, announces and times it; showToast holds it while
// onFocusWithin says focus is inside, so a keyboard can reach its action.

describe("Toast", () => {
  it("shows its title, description and action", () => {
    render(<Toast title="Added Birch" description="Engineer" action={<button type="button">Open</button>} />);
    expect(screen.getByText("Added Birch")).toBeInTheDocument();
    expect(screen.getByText("Engineer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open" })).toBeInTheDocument();
  });

  it("says when focus moves into it, and when it leaves, not when it moves inside", async () => {
    const user = userEvent.setup();
    const onFocusWithin = vi.fn();
    render(
      <>
        <Toast
          title="Added Birch"
          action={
            <>
              <button type="button">Open</button>
              <button type="button">Dismiss</button>
            </>
          }
          onFocusWithin={onFocusWithin}
        />
        <button type="button">Elsewhere</button>
      </>,
    );
    await user.tab();
    expect(onFocusWithin).toHaveBeenLastCalledWith(true);
    onFocusWithin.mockClear();
    await user.tab();
    expect(onFocusWithin).not.toHaveBeenCalledWith(false);
    await user.tab();
    expect(onFocusWithin).toHaveBeenLastCalledWith(false);
  });
});
