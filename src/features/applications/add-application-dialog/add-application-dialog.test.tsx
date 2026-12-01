import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AddApplicationDialog } from "@/features/applications/add-application-dialog/add-application-dialog";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("@/app/applications/actions", () => ({ createApplicationAction: vi.fn() }));

const PROMPT = "You have unsaved changes. Leaving now throws them away.";

let back: ReturnType<typeof vi.spyOn>;
let go: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        // A wide screen: the dialog, not the sheet.
        matches: query.includes("min-width"),
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
  back = vi.spyOn(window.history, "back").mockImplementation(() => {});
  go = vi.spyOn(window.history, "go").mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

// The phone's sheet (vaul) is checked by its stories in Chromium (add-application-dialog.stories.tsx,
// Mobile): under happy-dom, vaul leaves Radix's focus guards aria-hidden, which axe here refuses.
describe("Add application's dialog (BIG-283)", () => {
  it("is a dialog named Add application, with Close, on wide screens", () => {
    render(<AddApplicationDialog />);
    const dialog = screen.getByRole("dialog", { name: "Add application" });
    expect(within(dialog).getByRole("form", { name: "New application" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("goes Back on Close when nothing is typed", async () => {
    const user = userEvent.setup();
    render(<AddApplicationDialog />);
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(back).toHaveBeenCalledOnce();
    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();
  });

  it("asks first, in the dialog, on Close with anything typed; Discard then goes Back", async () => {
    const user = userEvent.setup();
    render(<AddApplicationDialog />);
    const dialog = screen.getByRole("dialog", { name: "Add application" });
    await user.type(within(dialog).getByLabelText("Company"), "Acme");
    await user.click(within(dialog).getByRole("button", { name: "Close" }));

    expect(within(dialog).getByRole("alert")).toHaveTextContent(PROMPT);
    expect(back).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Discard" }));
    expect(go).toHaveBeenCalledWith(-1);
  });

  it("keeps what's typed on Keep editing", async () => {
    const user = userEvent.setup();
    render(<AddApplicationDialog />);
    const dialog = screen.getByRole("dialog", { name: "Add application" });
    await user.type(within(dialog).getByLabelText("Company"), "Acme");
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await user.click(within(dialog).getByRole("button", { name: "Keep editing" }));

    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText("Company")).toHaveValue("Acme");
    expect(back).not.toHaveBeenCalled();
    expect(go).not.toHaveBeenCalled();
  });
});
