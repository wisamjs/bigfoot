import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SaveResult } from "@/hooks/use-save-status";
import type { Application, ApplicationChanges } from "@/lib/applications";
import { application, interview } from "@/test/applications";
import { CloseDialog } from "@/features/applications/close-dialog/close-dialog";

// The clock is fixed so "the 15th of the shown month" is in the past and after the applied date.
const NOW = new Date(2026, 10, 28, 12);
/** What Close sends with the defaults: No offer, no cause, no note, closed today. */
const DEFAULTS = { status: "closed" as const, outcome: "no_offer" as const, cause: null, outcome_note: null, closed_on: "2026-11-28" };

const screenRound = interview("screen", { title: "Recruiter Screen", at: "2026-11-03T15:00:00Z" });
const ahead = interview("ahead", { title: "Technical", at: "2026-12-04T15:00:00Z", completed: false });
const tbd = interview("tbd", { title: "Leadership", at: null, completed: false });
const lumen = application("lumen", { company: "Lumen Bio", interviews: [screenRound, ahead, tbd] });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

function open(
  app: Application = lumen,
  onConfirm = vi.fn<(changes: ApplicationChanges) => Promise<SaveResult>>(async () => ({ ok: true })),
) {
  const user = userEvent.setup();
  const onClose = vi.fn();
  render(<CloseDialog app={app} open onConfirm={onConfirm} onClose={onClose} />);
  const name = app.status === "closed" ? "Edit outcome" : "Close application";
  return { user, onConfirm, onClose, dialog: screen.getByRole("dialog", { name }) };
}

/** Picks the 15th of the shown month in a row's date picker, and types a time when one is given. */
async function pickDate(user: ReturnType<typeof userEvent.setup>, row: HTMLElement, time?: string) {
  await user.click(within(row).getByRole("button", { name: /^Date, / }));
  await user.click(within(screen.getByRole("grid")).getByText("15"));
  if (time) await user.type(within(row).getByLabelText("Time"), time);
}

/** An interview's row: its list item, named by its title. */
const row = (dialog: HTMLElement, name: string) => within(dialog).getByRole("listitem", { name });

describe("Close dialog", () => {
  it("closes as No offer with no cause, today's closed date, and no interviews to ask about, in one click", async () => {
    const { user, dialog, onConfirm } = open(application("oak", { company: "Oak", applied_on: "2026-11-01" }));
    expect(within(dialog).getByRole("radio", { name: "No offer" })).toBeChecked();
    expect(within(dialog).queryByRole("heading", { name: "What became of these interviews?" })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Close application" }));
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith({ ...DEFAULTS, interviews: [] });
  });

  it("asks about each interview by its Round, every row starting on Cancelled, and confirms in one click (BIG-367)", async () => {
    const { user, dialog, onConfirm, onClose } = open();
    const technical = within(dialog).getByRole("radiogroup", { name: "Round 2 · Technical" });
    const leadership = within(dialog).getByRole("radiogroup", { name: "Round 3 · Leadership" });
    expect(within(technical).getByRole("radio", { name: "Cancelled" })).toBeChecked();
    expect(within(technical).getByRole("radio", { name: "Happened" })).not.toBeChecked();
    expect(within(technical).getByRole("radio", { name: "Still on" })).not.toBeChecked();
    expect(within(leadership).getByRole("radio", { name: "Cancelled" })).toBeChecked();
    // Still on is only for an interview with a date.
    expect(within(leadership).queryByRole("radio", { name: "Still on" })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Close application" }));
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith({
      ...DEFAULTS,
      interviews: [
        { id: "ahead", cancelled: true },
        { id: "tbd", cancelled: true },
      ],
    });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("keeps an interview still ahead Scheduled when it's still on", async () => {
    const { user, dialog, onConfirm } = open();
    await user.click(within(dialog).getByRole("radio", { name: "Still on" }));
    await user.click(within(dialog).getByRole("button", { name: "Close application" }));
    expect(onConfirm.mock.calls[0][0].interviews).toEqual([
      { id: "ahead", at: "2026-12-04T15:00:00Z" },
      { id: "tbd", cancelled: true },
    ]);
  });

  it("asks when a dated interview still ahead happened, as it's dated after now", async () => {
    const { user, dialog, onConfirm } = open();
    const technical = row(dialog, "Round 2 · Technical");
    await user.click(within(technical).getByRole("radio", { name: "Happened" }));
    await pickDate(user, technical, "09:00");
    await user.click(within(dialog).getByRole("button", { name: "Close application" }));
    expect(onConfirm.mock.calls[0][0].interviews).toEqual([
      { id: "ahead", at: new Date(2026, 10, 15, 9).toISOString() },
      { id: "tbd", cancelled: true },
    ]);
  });

  it("asks when an Unscheduled interview happened, and saves that date", async () => {
    const { user, dialog, onConfirm } = open();
    const leadership = row(dialog, "Round 3 · Leadership");
    await user.click(within(leadership).getByRole("radio", { name: "Happened" }));
    await user.click(within(dialog).getByRole("button", { name: "Close application" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(within(leadership).getByRole("button", { name: /^Date, / })).toHaveAccessibleDescription("Enter when it happened.");
    await pickDate(user, leadership, "10:00");
    await user.click(within(dialog).getByRole("button", { name: "Close application" }));
    expect(onConfirm.mock.calls[0][0].interviews).toEqual([
      { id: "ahead", cancelled: true },
      { id: "tbd", at: new Date(2026, 10, 15, 10).toISOString() },
    ]);
  });

  it("refuses a date before the application was applied for", async () => {
    const { user, dialog, onConfirm } = open({ ...lumen, applied_on: "2026-11-20" });
    const leadership = row(dialog, "Round 3 · Leadership");
    await user.click(within(leadership).getByRole("radio", { name: "Happened" }));
    await pickDate(user, leadership, "10:00");
    await user.click(within(dialog).getByRole("button", { name: "Close application" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(within(leadership).getByRole("button", { name: /^Date, / })).toHaveAccessibleDescription(
      "Enter a date on or after the day you applied.",
    );
  });

  it("keeps a failure in the dialog, beside its button", async () => {
    const { user, dialog, onClose } = open(
      lumen,
      vi.fn(async (): Promise<SaveResult> => ({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." })),
    );
    await user.click(within(dialog).getByRole("button", { name: "Close application" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Couldn’t reach Bigfoot’s server. Try again.");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("clears a cause that no longer fits when the outcome switches, and saves Offer with Declined offer", async () => {
    const closed = application("oak", {
      company: "Oak",
      status: "closed",
      outcome: "no_offer",
      cause: "rejected",
      closed_on: "2026-11-20",
    });
    const { user, dialog, onConfirm } = open(closed);
    expect(within(dialog).getByRole("combobox", { name: "Cause" })).toHaveTextContent("Rejected");
    await user.click(within(dialog).getByRole("radio", { name: "Offer" }));
    expect(within(dialog).getByRole("combobox", { name: "Cause" })).toHaveTextContent("None");
    await user.click(within(dialog).getByRole("combobox", { name: "Cause" }));
    const list = screen.getByRole("listbox");
    expect(within(list).queryByRole("option", { name: "Rejected" })).not.toBeInTheDocument();
    await user.click(within(list).getByRole("option", { name: "Declined offer" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    // Edit outcome… keeps the closed date: only the ending is sent.
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith({ outcome: "offer", cause: "declined_offer", outcome_note: null });
  });

  it("starts on a given cause and the outcome it goes with, as Reports' Close as No response opens it", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn<(changes: ApplicationChanges) => Promise<SaveResult>>(async () => ({ ok: true }));
    const oak = application("oak", { company: "Oak", applied_on: "2026-11-01" });
    render(<CloseDialog app={oak} cause="no_response" open onConfirm={onConfirm} onClose={vi.fn()} />);
    const dialog = screen.getByRole("dialog", { name: "Close application" });
    expect(within(dialog).getByRole("radio", { name: "No offer" })).toBeChecked();
    expect(within(dialog).getByRole("combobox", { name: "Cause" })).toHaveTextContent("No response");
    await user.click(within(dialog).getByRole("button", { name: "Close application" }));
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith({ ...DEFAULTS, cause: "no_response", interviews: [] });
  });
});
