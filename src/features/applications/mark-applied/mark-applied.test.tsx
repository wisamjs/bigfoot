import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/applications/actions";
import { showToast } from "@/components/ui";
import { MarkApplied } from "@/features/applications/mark-applied/mark-applied";

// The toast is Sonner's, whose list outlives each test: what Mark applied shows in it, checked here.
vi.mock("@/components/ui", async (original) => ({ ...(await original<typeof import("@/components/ui")>()), showToast: vi.fn() }));

vi.mock("@/app/applications/actions", () => ({ markAppliedAction: vi.fn(), markAppliedAndOpenAction: vi.fn() }));

const birch = { id: "p-1", company: "Birch", title: "Engineer" };

beforeEach(() => {
  // Nov 28 2026, so today is fixed and the 20th is a day of the calendar's month alone.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 28, 12));
  vi.mocked(showToast).mockReset();
  vi.mocked(actions.markAppliedAction).mockReset().mockResolvedValue({ ok: true });
  // The real one redirects to the application's page instead of returning.
  vi.mocked(actions.markAppliedAndOpenAction)
    .mockReset()
    .mockReturnValue(new Promise(() => {}));
});

afterEach(() => {
  vi.useRealTimers();
});

async function open(place: "list" | "page") {
  const user = userEvent.setup();
  render(<MarkApplied posting={birch} place={place} />);
  await user.click(screen.getByRole("button", { name: "Mark applied : Birch, Engineer" }));
  return { user, dialog: screen.getByRole("dialog", { name: "When did you apply?" }) };
}

describe("Mark applied (BIG-305)", () => {
  it("asks when the job seeker applied, today unless they change it, and sends nothing until asked", async () => {
    const { dialog } = await open("list");
    expect(within(dialog).getByRole("button", { name: /^Applied, / })).toHaveAccessibleName(/Nov 28, 2026/);
    expect(dialog).toHaveTextContent("Birch, Engineer, moves to your applications.");
    expect(actions.markAppliedAction).not.toHaveBeenCalled();
  });

  it("marks it applied today from the postings list, and says so in a toast whose Open opens the application", async () => {
    const { user, dialog } = await open("list");
    await user.click(within(dialog).getByRole("button", { name: "Mark applied" }));
    expect(actions.markAppliedAction).toHaveBeenCalledExactlyOnceWith("p-1", "2026-11-28");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(showToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Applied to Birch", description: "Engineer" }));
    render(vi.mocked(showToast).mock.calls[0][0].action);
    expect(screen.getByRole("link", { name: "Open Birch" })).toHaveAttribute("href", "/applications/p-1");
  });

  it("marks it applied on a day picked instead", async () => {
    const { user, dialog } = await open("list");
    await user.click(within(dialog).getByRole("button", { name: /^Applied, / }));
    await user.click(within(screen.getByRole("grid")).getByText("20"));
    await user.click(within(dialog).getByRole("button", { name: "Mark applied" }));
    expect(actions.markAppliedAction).toHaveBeenCalledExactlyOnceWith("p-1", "2026-11-20");
  });

  it("goes on to the application's page from the posting page, with no toast", async () => {
    const { user, dialog } = await open("page");
    await user.click(within(dialog).getByRole("button", { name: "Mark applied" }));
    expect(actions.markAppliedAndOpenAction).toHaveBeenCalledExactlyOnceWith("p-1", "2026-11-28");
    expect(actions.markAppliedAction).not.toHaveBeenCalled();
    expect(within(dialog).getByRole("button", { name: "Saving…" })).toBeDisabled();
    expect(showToast).not.toHaveBeenCalled();
  });

  it("stays open and says why when it fails, and Cancel sends nothing", async () => {
    vi.mocked(actions.markAppliedAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
    const { user, dialog } = await open("list");
    await user.click(within(dialog).getByRole("button", { name: "Mark applied" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Couldn’t reach Bigfoot’s server. Try again.");
    expect(showToast).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(actions.markAppliedAction).toHaveBeenCalledOnce();
  });
});
