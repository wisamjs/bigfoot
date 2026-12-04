import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/applications/actions";
import { application, interview } from "@/test/applications";
import { InterviewEditor } from "@/features/applications/interview-editor/interview-editor";
import { hasInterviewNotes, prepLookBack, takeawayShowsOn } from "@/lib/applications";
import { NOTES_PAUSE_MS } from "@/features/applications/interview-notes-form/interview-notes-form";
import { UnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";
import { replaceRich, richValue, typeRich } from "@/test/rich-text";
import { longWeekday, shortDay } from "@/lib/format";
import { expectNothingInjected, forgetXss, XSS_NOW, XSS_TEXT } from "@/test/xss";

// The editor guards leaving the page, which needs the router.
vi.mock("next/navigation", () => import("@/test/navigation"));

// Server Actions are mocked at their module: what the page sends, not how it reaches the API.
vi.mock("@/app/applications/actions", () => ({
  updateInterviewAction: vi.fn(),
  deleteInterviewAndLeaveAction: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(actions.updateInterviewAction).mockReset().mockResolvedValue({ ok: true });
  // On success the action redirects, so it never comes back.
  // On success the action redirects, so it never comes back.
  vi.mocked(actions.deleteInterviewAndLeaveAction)
    .mockReset()
    .mockReturnValue(new Promise(() => {}));
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({ matches: query.includes("min-width"), addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList,
  );
});

const technical = interview("i1", {
  application_id: "birch",
  category: "technical",
  title: "Technical",
  how_it_went: "Asked about caching",
});
const birch = application("birch", { company: "Birch", interviews: [technical] });

/** The page puts the editor inside UnsavedChanges, with the heading. */
function openPage(app = birch, current = technical) {
  const user = userEvent.setup();
  render(
    <UnsavedChanges>
      <Link href="/home">Home</Link>
      <InterviewEditor app={app} interview={current} />
    </UnsavedChanges>,
  );
  return { user };
}

const editNotes = () => screen.getByRole("button", { name: "Edit interview notes" });
const notesField = () => screen.getByRole("textbox", { name: "How it went" });
const askedField = () => screen.getByRole("textbox", { name: "What they asked" });
const takeawayField = () => screen.getByRole("textbox", { name: "Takeaway for next time" });

describe("the interview page", () => {
  it("reads the interview notes as text, and no kind or date field (they're in the heading's Edit details)", () => {
    openPage();
    expect(screen.queryByLabelText("Kind")).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Date and time" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Interview notes" })).toBeInTheDocument();
    expect(screen.getByText("Asked about caching")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("writes the interview notes in a field opened by Edit, and saves them", async () => {
    const { user } = openPage();
    await user.click(editNotes());
    expect(await richValue(notesField())).toBe("Asked about caching");
    expect(askedField()).toHaveFocus();

    await typeRich(notesField(), " and queues");
    await user.tab();
    expect(actions.updateInterviewAction).toHaveBeenCalledWith("birch", "i1", { how_it_went: "Asked about caching and queues" });
    expect(await screen.findByText("Saved")).toBeInTheDocument();
  });

  it("works the same for an interview of a Closed application", async () => {
    const closed = { ...birch, status: "closed" as const, outcome: "no_offer" as const, cause: "rejected" as const };
    const { user } = openPage(closed);
    await user.click(editNotes());
    await typeRich(notesField(), "!");
    await user.tab();
    expect(actions.updateInterviewAction).toHaveBeenCalledWith("birch", "i1", { how_it_went: "Asked about caching!" });
  });

  it("asks before deleting, warning about the interview notes, then deletes and leaves", async () => {
    const { user } = openPage();
    await user.click(screen.getByRole("button", { name: /^More actions/ }));
    await user.click(screen.getByRole("menuitem", { name: "Delete interview" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete interview?" });
    expect(dialog).toHaveTextContent("will be deleted, with its interview notes");
    expect(actions.deleteInterviewAndLeaveAction).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(actions.deleteInterviewAndLeaveAction).toHaveBeenCalledWith("birch", "i1");
  });

  it("keeps the interview when the dialog is cancelled", async () => {
    const { user } = openPage();
    await user.click(screen.getByRole("button", { name: /^More actions/ }));
    await user.click(screen.getByRole("menuitem", { name: "Delete interview" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(actions.deleteInterviewAndLeaveAction).not.toHaveBeenCalled();
  });

  it("names the interview and its notes in the delete warning, with Cancel focused", async () => {
    const { user } = openPage();
    await user.click(screen.getByRole("button", { name: /^More actions/ }));
    await user.click(screen.getByRole("menuitem", { name: "Delete interview" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete interview?" });
    expect(dialog).toHaveTextContent(/Technical on Nov \d+ will be deleted, with its interview notes\. This can’t be undone\./);
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("leaves the notes out of the warning when there are none", async () => {
    const bare = interview("i1", { application_id: "birch", category: "technical", title: "Technical" });
    // Completed with no notes: the fields are open already.
    const { user } = openPage(application("birch", { company: "Birch", interviews: [bare] }), bare);
    await user.click(screen.getByRole("button", { name: /^More actions/ }));
    await user.click(screen.getByRole("menuitem", { name: "Delete interview" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent(/Technical on \w+ \d+ will be deleted\. This can’t be undone\./);
  });

  it("stays open and says why when deleting fails", async () => {
    vi.mocked(actions.deleteInterviewAndLeaveAction).mockResolvedValue({ ok: false, error: "Interview not found" });
    const { user } = openPage();
    await user.click(screen.getByRole("button", { name: /^More actions/ }));
    await user.click(screen.getByRole("menuitem", { name: "Delete interview" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete interview?" });
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Interview not found");
  });

  it("asks before leaving with interview notes still inside their typing pause", async () => {
    const { user } = openPage();
    // Typing and then leaving at once: the link click blurs the notes, whose save hangs.
    vi.mocked(actions.updateInterviewAction).mockReturnValue(new Promise(() => {}));
    await user.click(editNotes());
    await typeRich(notesField(), " and queues");
    await user.click(screen.getByRole("link", { name: "Home" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("You have unsaved changes.");
    expect(screen.getByRole("button", { name: "Keep editing" })).toHaveFocus();
  });
});

describe("Interview notes", () => {
  // Cancelled, so it starts with Add interview notes rather than open fields, as a completed one
  // does, or a folded line, as an upcoming one does.
  const blank = interview("i1", {
    application_id: "oak",
    category: "recruiter",
    title: "Recruiter Screen",
    completed: false,
    at: null,
    cancelled: true,
  });
  const oak = application("oak", { company: "Oak", status: "closed", interviews: [blank] });
  const upcomingBlank = { ...blank, at: new Date(Date.now() + 2 * 86_400_000).toISOString(), cancelled: false };

  // The pause before notes save is a timer; user-event's own delays keep running with the clock.
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function pause(ms = NOTES_PAUSE_MS) {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  }

  /** The page with its notes open for writing: Add interview notes when empty, Edit otherwise. */
  async function openNotes(current = blank) {
    const { user } = openPage({ ...oak, interviews: [current] }, current);
    await user.click(screen.getByRole("button", { name: hasInterviewNotes(current) ? "Edit interview notes" : "Add interview notes" }));
    return { user, notes: notesField() };
  }

  it('has Done, no Save button, and no "Saves as you type" text', async () => {
    await openNotes();
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Save/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Saves as you type/)).not.toBeInTheDocument();
  });

  it("saves on leaving the field, trimmed, keeping line breaks", async () => {
    const { user, notes } = await openNotes();
    await typeRich(notes, " Friendly.\nAsk about the team. ");
    expect(actions.updateInterviewAction).not.toHaveBeenCalled();
    await user.tab();
    expect(actions.updateInterviewAction).toHaveBeenCalledExactlyOnceWith("oak", "i1", {
      how_it_went: "Friendly.\n\nAsk about the team.",
    });
  });

  it("saves after a pause in typing, and the pause starts over with each key", async () => {
    const { user, notes } = await openNotes();
    await typeRich(notes, "Fri");
    pause(NOTES_PAUSE_MS / 2);
    await typeRich(notes, " end");
    pause(NOTES_PAUSE_MS / 2);
    expect(actions.updateInterviewAction).not.toHaveBeenCalled();

    pause(NOTES_PAUSE_MS / 2);
    expect(actions.updateInterviewAction).toHaveBeenCalledExactlyOnceWith("oak", "i1", { how_it_went: "Fri end" });

    // Leaving the field with nothing new to save sends nothing more.
    await user.tab();
    expect(actions.updateInterviewAction).toHaveBeenCalledTimes(1);
  });

  it("clears notes when they are emptied, and has nothing to save when only spaces are typed", async () => {
    const { user, notes } = await openNotes(technical);
    await replaceRich(notes, "");
    await typeRich(notes, "  ");
    await user.tab();
    expect(actions.updateInterviewAction).toHaveBeenCalledWith("oak", "i1", { how_it_went: null });
  });

  it("sends nothing when only spaces are typed into empty notes", async () => {
    const { user, notes } = await openNotes();
    await typeRich(notes, "   ");
    await user.tab();
    pause();
    expect(actions.updateInterviewAction).not.toHaveBeenCalled();
  });

  it("keeps typing possible while a save is in flight, and never sends two saves at once", async () => {
    let settle!: (result: actions.ActionResult) => void;
    vi.mocked(actions.updateInterviewAction).mockReturnValueOnce(new Promise((resolve) => (settle = resolve)));
    const { user, notes } = await openNotes();
    await typeRich(notes, "One");
    await user.tab();
    expect(screen.getAllByRole("status").map((status) => status.textContent)).toContain("How it went: Saving…");

    await typeRich(notes, " two");
    await user.tab();
    pause();
    expect(actions.updateInterviewAction).toHaveBeenCalledTimes(1);

    await act(async () => settle({ ok: true }));
    expect(actions.updateInterviewAction).toHaveBeenCalledTimes(2);
    expect(actions.updateInterviewAction).toHaveBeenLastCalledWith("oak", "i1", { how_it_went: "One two" });
    expect(await richValue(notes)).toBe("One two");
  });

  it("keeps what was written and shows why saving failed", async () => {
    vi.mocked(actions.updateInterviewAction).mockResolvedValue({ ok: false, error: "Interview notes are too long" });
    const { user, notes } = await openNotes();
    await typeRich(notes, "Kept");
    await user.tab();
    expect(await screen.findByRole("alert")).toHaveTextContent("Interview notes are too long");
    expect(await richValue(notes)).toBe("Kept");
  });

  it("counts characters of the Markdown only near the limit, and refuses to save past it", async () => {
    const { user, notes } = await openNotes();
    expect(document.body).not.toHaveTextContent("of 20,000 characters");
    // Bold's ** count: the limit is on what's stored.
    await replaceRich(notes, `**${"x".repeat(17_996)}**`);
    expect(document.body).toHaveTextContent("18,000 of 20,000 characters");

    await replaceRich(notes, "x".repeat(20_001));
    await user.tab();
    expect(await screen.findByText("How it went can be at most 20,000 characters.")).toBeInTheDocument();
    expect(notes).toHaveAttribute("aria-invalid", "true");
    expect(actions.updateInterviewAction).not.toHaveBeenCalled();
  });

  it("says there are none, with Add interview notes, which opens the field", async () => {
    const { user } = openPage({ ...oak, interviews: [blank] }, blank);
    expect(screen.getByText("No interview notes yet.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit interview notes" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add interview notes" }));
    expect(askedField()).toHaveFocus();
  });

  it.each([
    ["a Scheduled", upcomingBlank],
    ["an Unscheduled", { ...blank, at: null, cancelled: false }],
  ])("folds %s interview's empty notes to one line until it's over, with no button", (_kind, current) => {
    openPage({ ...oak, status: "active", interviews: [current] }, current);
    const region = screen.getByRole("region", { name: "Interview notes" });
    expect(region).toHaveTextContent(/^Interview notes open once it’s over\.$/);
    expect(within(region).queryByRole("button")).not.toBeInTheDocument();
    expect(within(region).queryByRole("heading")).not.toBeInTheDocument();
  });

  it("reads how it went formatted from its Markdown", () => {
    const formatted = interview("i1", {
      application_id: "oak",
      how_it_went: "# Round one\n\n**Strong** on *caching*, <u>weak</u> on queues.\n\n1. Send a thank-you\n2. Ask about on-call",
    });
    openPage({ ...oak, interviews: [formatted] }, formatted);
    const region = screen.getByRole("region", { name: "Interview notes" });
    // Under the card's h2, a "#" title is an h3.
    expect(within(region).getByRole("heading", { level: 3, name: "Round one" })).toBeInTheDocument();
    expect(within(region).getByText("Strong").tagName).toBe("STRONG");
    expect(within(region).getByText("caching").tagName).toBe("EM");
    expect(within(region).getByText("weak").tagName).toBe("U");
    const list = within(region).getAllByRole("list")[0];
    expect(list.tagName).toBe("OL");
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Send a thank-you", "Ask about on-call"]);
  });

  it("shows lines starting with a dash as a list", () => {
    const listed = interview("i1", { application_id: "oak", how_it_went: "Went well.\n\n- Send a thank-you\n- Ask about on-call" });
    openPage({ ...oak, interviews: [listed] }, listed);
    const items = within(screen.getByRole("region", { name: "Interview notes" })).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual(["Send a thank-you", "Ask about on-call"]);
    expect(screen.getByText("Went well.")).toBeInTheDocument();
  });

  it("goes back to the text on Done, saving what was typed, and gives focus back to Edit", async () => {
    const { user, notes } = await openNotes(technical);
    await typeRich(notes, " More.");
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(actions.updateInterviewAction).toHaveBeenCalledExactlyOnceWith("oak", "i1", { how_it_went: "Asked about caching More." });
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Asked about caching More.")).toBeInTheDocument();
    await waitFor(() => expect(editNotes()).toHaveFocus());
  });

  it("stays in the field on Done while a save has failed", async () => {
    vi.mocked(actions.updateInterviewAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server." });
    const { user, notes } = await openNotes();
    await typeRich(notes, "Kept");
    await user.tab();
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t reach Bigfoot’s server.");
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(notesField()).toHaveFocus();
    expect(await richValue(notesField())).toBe("Kept");
  });

  it("saves each field by itself, with its own save status", async () => {
    const { user } = await openNotes();
    await user.type(askedField(), "Why us?{Enter}Why now?");
    await user.type(takeawayField(), "Slow down");
    await user.tab();
    expect(actions.updateInterviewAction).toHaveBeenNthCalledWith(1, "oak", "i1", { what_they_asked: "Why us?\nWhy now?" });
    expect(actions.updateInterviewAction).toHaveBeenNthCalledWith(2, "oak", "i1", { takeaway: "Slow down" });
    await waitFor(() =>
      expect(screen.getAllByRole("status").map((status) => status.textContent)).toEqual(
        expect.arrayContaining(["What they asked: Saved", "Takeaway for next time: Saved"]),
      ),
    );
  });

  it("keeps the takeaway to one short line", async () => {
    await openNotes();
    expect(takeawayField()).toHaveAttribute("maxlength", "500");
    expect(takeawayField().tagName).toBe("INPUT");
  });

  it("reads the takeaway in its own card above the notes, and what they asked as a list under They asked", () => {
    const full = interview("i1", {
      application_id: "oak",
      what_they_asked: "Why us?\n\n Why now? ",
      how_it_went: "Went well.",
      takeaway: "Lead with the decision.",
    });
    openPage({ ...oak, interviews: [full] }, full);
    expect(screen.getByRole("region", { name: "Takeaway for next time" })).toHaveTextContent("Lead with the decision.");
    const asked = screen.getByRole("list", { name: "They asked" });
    expect(
      within(asked)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Why us?", "Why now?"]);
    expect(screen.getByText("Went well.")).toBeInTheDocument();
  });

  it("opens a completed interview with no notes straight into the three empty fields, under How did it go?", async () => {
    const fresh = interview("i1", { application_id: "oak" });
    openPage({ ...oak, interviews: [fresh] }, fresh);
    expect(screen.getByRole("heading", { level: 2, name: "How did it go?" })).toBeInTheDocument();
    expect(screen.getByText("Just finished · write it down while it’s fresh")).toBeInTheDocument();
    expect(askedField()).toHaveValue("");
    expect(await richValue(notesField())).toBe("");
    expect(takeawayField()).toHaveValue("");
    // Arriving at the page doesn't move focus into a field.
    expect(askedField()).not.toHaveFocus();
    expect(screen.queryByRole("button", { name: "Add interview notes" })).not.toBeInTheDocument();
  });

  it("asks before leaving with an unsaved takeaway, and Keep editing goes back to it", async () => {
    vi.mocked(actions.updateInterviewAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server." });
    const { user } = await openNotes();
    await user.type(takeawayField(), "Kept");
    await user.click(screen.getByRole("link", { name: "Home" }));
    expect(await screen.findByText(/You have unsaved changes/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    await waitFor(() => expect(takeawayField()).toHaveFocus());
  });
});

describe("Prep notes", () => {
  const DAY = 86_400_000;
  const inDays = (days: number) => new Date(Date.now() + days * DAY).toISOString();
  const weekdayOf = (iso: string) => longWeekday(new Date(iso));
  const dateOf = (iso: string) => shortDay(new Date(iso));

  function page(overrides: Parameters<typeof interview>[1]) {
    const current = interview("i1", { application_id: "elm", category: "technical", title: "Technical", ...overrides });
    return openPage(application("elm", { company: "Elm", interviews: [current] }), current);
  }

  const prepField = () => screen.getByRole("textbox", { name: "Prep notes" });

  describe("before the interview", () => {
    it("shows the Before card first, then interview notes folded until it's over", () => {
      page({ completed: false, at: inDays(2), prep_notes: "Review caching" });
      expect(screen.getAllByRole("region")).toEqual([
        screen.getByRole("region", { name: "Prep notes" }),
        screen.getByRole("region", { name: "Interview notes" }),
      ]);
      expect(screen.getByText("Review caching")).toBeInTheDocument();
      expect(screen.getByText("Interview notes open once it’s over.")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Add interview notes" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Show prep notes/ })).not.toBeInTheDocument();
    });

    it('says "Get ready for" the weekday within the next 7 days, and the date after that', async () => {
      const soon = inDays(2);
      page({ completed: false, at: soon });
      expect(await screen.findByText(`Get ready for ${weekdayOf(soon)}`)).toBeInTheDocument();
    });

    it('says "Get ready for" the date when it is a week or more away', async () => {
      const later = inDays(20);
      page({ completed: false, at: later });
      expect(await screen.findByText(`Get ready for ${dateOf(later)}`)).toBeInTheDocument();
    });

    it("offers Add prep notes while there are none, which opens the field", async () => {
      const { user } = page({ completed: false, at: inDays(2) });
      await user.click(screen.getByRole("button", { name: "Add prep notes" }));
      expect(prepField()).toHaveFocus();
    });

    it("saves prep notes by themselves, on their own field, leaving interview notes alone", async () => {
      const { user } = page({ completed: false, at: inDays(2) });
      await user.click(screen.getByRole("button", { name: "Add prep notes" }));
      await typeRich(prepField(), "  Review caching ");
      await user.tab();
      expect(actions.updateInterviewAction).toHaveBeenCalledExactlyOnceWith("elm", "i1", { prep_notes: "Review caching" });
      expect(await screen.findByText("Saved")).toBeInTheDocument();
    });

    it("edits with Edit and Done, gives focus back to Edit, and shows what was typed", async () => {
      const { user } = page({ completed: false, at: inDays(2), prep_notes: "Review caching" });
      await user.click(screen.getByRole("button", { name: "Edit prep notes" }));
      await typeRich(prepField(), " and queues");
      await user.click(screen.getByRole("button", { name: "Done" }));
      expect(actions.updateInterviewAction).toHaveBeenCalledWith("elm", "i1", { prep_notes: "Review caching and queues" });
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
      await waitFor(() => expect(screen.getByRole("button", { name: "Edit prep notes" })).toHaveFocus());
    });

    it("asks before leaving with prep notes not yet saved", async () => {
      const { user } = page({ completed: false, at: inDays(2) });
      vi.mocked(actions.updateInterviewAction).mockReturnValue(new Promise(() => {}));
      await user.click(screen.getByRole("button", { name: "Add prep notes" }));
      await typeRich(prepField(), "Review caching");
      await user.click(screen.getByRole("link", { name: "Home" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("You have unsaved changes.");
    });

    it("shows interview notes normally once written, in the After card", () => {
      page({ completed: false, at: inDays(2), how_it_went: "Moved up." });
      expect(screen.getByText("Moved up.")).toBeInTheDocument();
      expect(screen.getByText("After")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Edit interview notes" })).toBeInTheDocument();
      expect(screen.queryByText("Interview notes open once it’s over.")).not.toBeInTheDocument();
    });
  });

  describe("after the interview", () => {
    it("shows interview notes first, then prep notes folded to their first lines", async () => {
      const { user } = page({ how_it_went: "Went well.", prep_notes: "One\nTwo\nThree\nFour" });
      const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
      expect(headings).toEqual(["Interview notes", "Prep notes"]);
      const prep = screen.getByRole("region", { name: "Prep notes" });
      expect(prep).toHaveTextContent("One");
      expect(prep).toHaveTextContent("Two");
      expect(prep).not.toHaveTextContent("Three");
      expect(within(prep).queryByRole("button", { name: "Edit prep notes" })).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Show prep notes" }));
      expect(prep).toHaveTextContent("Four");
      expect(screen.getByRole("button", { name: "Hide prep notes" })).toHaveAttribute("aria-expanded", "true");
      expect(within(prep).getByRole("button", { name: "Edit prep notes" })).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Hide prep notes" }));
      expect(prep).not.toHaveTextContent("Four");
    });

    it("leaves the prep notes card out when there are none", () => {
      page({ how_it_went: "Went well." });
      expect(screen.queryByRole("region", { name: "Prep notes" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Prep notes/ })).not.toBeInTheDocument();
    });

    it("edits folded prep notes once opened", async () => {
      const { user } = page({ prep_notes: "Review caching" });
      await user.click(screen.getByRole("button", { name: "Show prep notes" }));
      await user.click(screen.getByRole("button", { name: "Edit prep notes" }));
      await typeRich(prepField(), "!");
      await user.tab();
      expect(actions.updateInterviewAction).toHaveBeenCalledExactlyOnceWith("elm", "i1", { prep_notes: "Review caching!" });
    });
  });

  it("is named in the delete warning, with the interview notes when both are there", async () => {
    const { user } = page({ how_it_went: "Went well.", prep_notes: "Review caching" });
    await user.click(screen.getByRole("button", { name: /^More actions/ }));
    await user.click(screen.getByRole("menuitem", { name: "Delete interview" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "will be deleted, with its interview notes and prep notes. This can’t be undone.",
    );
  });

  it("is named alone in the delete warning when it is all there is", async () => {
    const { user } = page({ prep_notes: "Review caching" });
    await user.click(screen.getByRole("button", { name: /^More actions/ }));
    await user.click(screen.getByRole("menuitem", { name: "Delete interview" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("will be deleted, with its prep notes. This can’t be undone.");
  });
});

describe("takeaways that apply (BIG-181)", () => {
  const DAY = 86_400_000;
  const daysFromNow = (days: number) => new Date(Date.now() + days * DAY).toISOString();
  const manager = interview("manager", {
    application_id: "lumen",
    category: "hiring_manager",
    title: "Hiring Manager",
    at: daysFromNow(-10),
    what_they_asked: "Why us?\nWhy now?",
    takeaway: "Lead with the decision.",
  });
  const deepDive = interview("deep-dive", {
    application_id: "lumen",
    category: "project_deep_dive",
    title: "Technical Deep-Dive",
    at: daysFromNow(2),
    completed: false,
  });
  const lumen = application("lumen", { company: "Lumen Bio", interviews: [manager, deepDive] });
  const tilthManager = interview("tilth-manager", {
    application_id: "tilth",
    category: "hiring_manager",
    title: "Hiring Manager",
    at: daysFromNow(1),
    completed: false,
  });
  const tilth = application("tilth", { company: "Tilth Agritech", interviews: [tilthManager] });
  const apps = [lumen, tilth];

  function openWith(props: Parameters<typeof InterviewEditor>[0]) {
    render(
      <UnsavedChanges>
        <InterviewEditor {...props} />
      </UnsavedChanges>,
    );
  }

  it("shows an upcoming interview's takeaways and They asked last time in its prep notes card", () => {
    openWith({ app: lumen, interview: deepDive, lookBack: prepLookBack(apps, lumen, deepDive) });
    const prep = screen.getByRole("region", { name: "Prep notes" });
    const [takeaway] = within(within(prep).getByRole("list", { name: "Takeaways for this interview" })).getAllByRole("listitem");
    expect(takeaway).toHaveTextContent(/^Takeaway from Hiring Manager · .+Lead with the decision\.$/);
    expect(within(within(prep).getByRole("list", { name: "They asked last time" })).getAllByRole("listitem")).toHaveLength(2);
  });

  it("says where a completed interview's takeaway shows, linking there", () => {
    openWith({ app: lumen, interview: manager, showsOn: takeawayShowsOn(apps, lumen, manager) });
    const card = screen.getByRole("region", { name: "Takeaway for next time" });
    const links = within(card).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Shows on Round 2 · Technical Deep-Dive, in 2 days",
      "Shows on your next Hiring manager: Tilth Agritech, tomorrow",
    ]);
    expect(links[0]).toHaveAttribute("href", "/applications/lumen/interviews/deep-dive");
    expect(links[1]).toHaveAttribute("href", "/applications/tilth/interviews/tilth-manager");
  });

  it("says nothing about where it shows when nothing is ahead", () => {
    const alone = { ...lumen, interviews: [manager] };
    openWith({ app: alone, interview: manager, showsOn: takeawayShowsOn([alone], alone, manager) });
    expect(within(screen.getByRole("region", { name: "Takeaway for next time" })).queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("typed script (BIG-89): the interview notes on the interview page", () => {
  beforeEach(() => {
    forgetXss();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(XSS_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(XSS_TEXT)("send %j exactly as typed", async (payload) => {
    const user = userEvent.setup();
    // Cancelled, so its empty notes offer Add interview notes.
    const current = interview("i1", { application_id: "birch", at: null, completed: false, cancelled: true });
    render(
      <InterviewEditor app={application("birch", { company: "Birch", status: "closed", interviews: [current] })} interview={current} />,
    );
    await user.click(screen.getByRole("button", { name: "Add interview notes" }));
    await user.paste(payload);
    await user.tab();
    // Add interview notes puts focus in the first field, what they asked.
    expect(actions.updateInterviewAction).toHaveBeenCalledWith("birch", "i1", { what_they_asked: payload.trim() });
    expectNothingInjected();
    // Read back as text too.
    await user.click(screen.getByRole("button", { name: "Done" }));
    expectNothingInjected();
  });
});
