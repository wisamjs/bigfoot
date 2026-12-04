import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/applications/actions";
import { application, interview } from "@/test/applications";
import { chooseOption } from "@/test/select";
import { InterviewEditor } from "@/features/applications/interview-editor/interview-editor";
import { UnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";

// Guarding leaving the page needs the router.
vi.mock("next/navigation", () => import("@/test/navigation"));

// Server Actions are mocked at their module: what the page sends, not how it reaches the API.
vi.mock("@/app/applications/actions", () => ({
  updateInterviewAction: vi.fn(),
  deleteInterviewAndLeaveAction: vi.fn(),
}));

/** Whether the window is as wide as a tablet or more, as matchMedia answers. */
let wide = true;

beforeEach(() => {
  vi.mocked(actions.updateInterviewAction).mockReset().mockResolvedValue({ ok: true });
  vi.mocked(actions.deleteInterviewAndLeaveAction)
    .mockReset()
    .mockReturnValue(new Promise(() => {}));
  wide = true;
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: query.includes("min-width") && wide,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
});

// 15:00 UTC on November 1st: the calendar opens on November, wherever the tests run.
const dana = { id: "p1", role: "Recruiter", name: "Dana Lee" };
const technical = interview("i1", {
  application_id: "birch",
  category: "technical",
  title: "Technical",
  at: "2026-11-01T15:00:00Z",
  participants: [dana],
});
const birch = application("birch", { company: "Birch", title: "Senior Engineer", interviews: [technical] });

/** The interview page's guarded column: the heading, the strip and the notes under one UnsavedChanges. */
function openPage(current = technical, app = birch, editDetails = false) {
  const user = userEvent.setup();
  render(
    <UnsavedChanges>
      <Link href="/home">Home</Link>
      <InterviewEditor app={app} interview={current} editDetails={editDetails} />
    </UnsavedChanges>,
  );
  return { user };
}

const editButton = () => screen.getByRole("button", { name: "Edit details" });
const form = () => screen.getByRole("form", { name: "Edit details" });

describe("the interview page heading", () => {
  it("shows the company and role, the title with its category, and the date and time", () => {
    openPage();
    expect(screen.getByText((_, el) => el?.tagName === "P" && el.textContent === "Birch · Senior Engineer")).toBeInTheDocument();
    // Brand pink only where it's a link: the company opens its application page; the Round is heading colour.
    expect(screen.getByRole("link", { name: "Birch" })).toHaveAttribute("href", `/applications/${birch.id}`);
    expect(screen.getByText("Round 1", { selector: "p > span" })).toHaveClass("text-heading");
    expect(screen.getByRole("heading", { level: 1, name: "Round 1 · Technical" })).toBeInTheDocument();
    // eslint-disable-next-line testing-library/no-node-access -- the date is a <time>, which has no role to query by.
    expect(document.querySelector("time")).toHaveAttribute("datetime", technical.at);
  });

  it("shows the job seeker's own title, with its category as a tag", () => {
    const paired = { ...technical, title: "Pair Programming" };
    openPage(paired, application("birch", { company: "Birch", interviews: [paired] }));
    expect(screen.getByRole("heading", { level: 1, name: "Round 1 · Pair Programming" })).toBeInTheDocument();
    expect(screen.getByText("Technical")).toBeInTheDocument();
  });

  it("says how far off a coming interview is, and how long ago a completed one was", () => {
    const soon = interview("i2", { application_id: "birch", completed: false, at: new Date(Date.now() + 2 * 86_400_000).toISOString() });
    const { user } = openPage(soon, application("birch", { company: "Birch", interviews: [soon] }));
    expect(screen.getByText("Upcoming · in 2 days")).toBeInTheDocument();
    expect(user).toBeDefined();
  });

  it("says Completed with the days ago, grey once the application is Closed, and shows its Closed badge", () => {
    const ago = interview("i3", { application_id: "birch", at: new Date(Date.now() - 10 * 86_400_000).toISOString() });
    openPage(ago, application("birch", { company: "Birch", interviews: [ago], status: "closed", outcome: "no_offer", cause: "rejected" }));
    const badge = screen.getByText("Completed · 10 days ago");
    expect(badge).toHaveClass("bg-tone-gray");
    expect(screen.getByText("Closed · Rejected")).toBeInTheDocument();
  });

  it("shows no Closed badge while the application is Active", () => {
    openPage();
    // The notes card's Done button (its fields are open: completed, no notes) isn't a badge.
    expect(screen.queryByText(/^Closed ·/)).not.toBeInTheDocument();
    expect(screen.getByText(/^Completed · /)).toHaveClass("bg-success-soft");
  });

  it("says who the job seeker is meeting under the title", () => {
    const sam = { id: "p2", role: "EM", name: "Sam" };
    const both = { ...technical, participants: [dana, sam] };
    openPage(both, application("birch", { company: "Birch", interviews: [both] }));
    expect(screen.getByText("With Dana Lee (Recruiter), Sam (EM)")).toBeInTheDocument();
  });

  it("asks who the job seeker is meeting on an interview from before participants, opening Edit details there", async () => {
    const older = { ...technical, participants: [] };
    const { user } = openPage(older, application("birch", { company: "Birch", interviews: [older] }));
    expect(screen.queryByText(/^With /)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add who you’re meeting" }));
    const role = within(form()).getByLabelText("Role");
    await waitFor(() => expect(role).toHaveFocus());
    await user.type(role, "Hiring Manager");
    await user.keyboard("{Enter}");
    expect(actions.updateInterviewAction).toHaveBeenCalledWith("birch", "i1", { participants: [{ role: "Hiring Manager", name: null }] });
    expect(await screen.findByText("With Hiring Manager")).toBeInTheDocument();
  });

  it("needs someone before Edit details saves, even when only the title changed", async () => {
    const older = { ...technical, participants: [] };
    const { user } = openPage(older, application("birch", { company: "Birch", interviews: [older] }));
    await user.click(editButton());
    await user.clear(within(form()).getByLabelText(/^Title/));
    await user.type(within(form()).getByLabelText(/^Title/), "Pairing");
    await user.click(within(form()).getByRole("button", { name: "Save" }));
    expect(screen.getByRole("group", { name: "Who you’re meeting" })).toHaveAccessibleDescription(
      "Add at least one person you’re meeting.",
    );
    expect(within(form()).getByLabelText("Role")).toHaveFocus();
    expect(actions.updateInterviewAction).not.toHaveBeenCalled();
  });

  it("edits a participant, changing them on every interview, and refuses removing the last one", async () => {
    const { user } = openPage();
    await user.click(editButton());
    const name = within(form()).getByLabelText(/^Name/);
    expect(form()).toHaveTextContent("Changing someone you’ve met before changes them on every interview they’re in.");
    await user.clear(name);
    await user.type(name, "Dana Lee-Park");
    await user.click(within(form()).getByRole("button", { name: "Save" }));
    expect(actions.updateInterviewAction).toHaveBeenCalledWith("birch", "i1", {
      participants: [{ id: "p1", role: "Recruiter", name: "Dana Lee-Park" }],
    });
    expect(await screen.findByText("With Dana Lee-Park (Recruiter)")).toBeInTheDocument();

    await user.click(editButton());
    await user.click(within(form()).getByRole("button", { name: "Remove Dana Lee-Park" }));
    // With nobody left, focus goes to adding someone; she's still offered among the application's people.
    await waitFor(() => expect(within(form()).getByRole("button", { name: "Add someone new" })).toHaveFocus());
    expect(within(form()).getByLabelText("Add someone you’ve met")).toBeInTheDocument();
    await user.click(within(form()).getByRole("button", { name: "Save" }));
    expect(screen.getByRole("group", { name: "Who you’re meeting" })).toHaveAccessibleDescription(
      "Add at least one person you’re meeting.",
    );
    expect(actions.updateInterviewAction).toHaveBeenCalledTimes(1);
  });

  it("turns the category, the title and the date into fields, with focus on the category", async () => {
    const { user } = openPage();
    await user.click(editButton());
    expect(screen.getByLabelText(/^Category/)).toHaveFocus();
    expect(screen.getByLabelText(/^Category/)).toHaveTextContent("Technical");
    expect(within(form()).getByLabelText(/^Title/)).toHaveValue("Technical");
    expect(screen.getByRole("group", { name: "Date and time" })).toBeInTheDocument();
    // The notes card has no category.
    expect(screen.getAllByLabelText(/^Category/)).toHaveLength(1);
  });

  it("saves a new category on Enter, its name following as the title, and gives focus back to the edit button", async () => {
    const { user } = openPage();
    await user.click(editButton());
    await chooseOption(user, screen.getByLabelText(/^Category/), "Culture");
    expect(within(form()).getByLabelText(/^Title/)).toHaveValue("Culture");
    await user.keyboard("{Enter}");

    expect(actions.updateInterviewAction).toHaveBeenCalledWith("birch", "i1", { category: "culture", title: "Culture" });
    expect(await screen.findByRole("heading", { level: 1, name: "Round 1 · Culture" })).toBeInTheDocument();
    await waitFor(() => expect(editButton()).toHaveFocus());
  });

  it("saves a title in the job seeker's words, trimmed, and keeps it when the category changes", async () => {
    const { user } = openPage();
    await user.click(editButton());
    const title = within(form()).getByLabelText(/^Title/);
    await user.clear(title);
    await user.type(title, "  Retrospective System Design ");
    await chooseOption(user, screen.getByLabelText(/^Category/), "System design");
    expect(title).toHaveValue("  Retrospective System Design ");
    await user.click(within(form()).getByRole("button", { name: "Save" }));

    expect(actions.updateInterviewAction).toHaveBeenCalledWith("birch", "i1", {
      category: "system_design",
      title: "Retrospective System Design",
    });
    expect(await screen.findByRole("heading", { level: 1, name: "Round 1 · Retrospective System Design" })).toBeInTheDocument();
    expect(screen.getByText("System design")).toBeInTheDocument();
  });

  it("refuses an empty title, says why, focuses it and sends nothing", async () => {
    const { user } = openPage();
    await user.click(editButton());
    const title = within(form()).getByLabelText(/^Title/);
    await user.clear(title);
    await user.click(within(form()).getByRole("button", { name: "Save" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Enter the title.");
    expect(title).toHaveFocus();
    expect(title).toHaveAttribute("aria-invalid", "true");
    expect(actions.updateInterviewAction).not.toHaveBeenCalled();
  });

  it("doesn't save on opening the date picker, then saves the picked date with its time", async () => {
    const { user } = openPage();
    await user.click(editButton());
    await user.click(within(form()).getByRole("button", { name: /^Date, / }));
    await user.click(within(screen.getByRole("grid")).getByText("15"));
    expect(actions.updateInterviewAction).not.toHaveBeenCalled();
    expect(form()).toBeInTheDocument();

    await user.click(within(form()).getByRole("button", { name: "Save" }));
    const saved = new Date(technical.at!);
    const expected = new Date(saved.getFullYear(), saved.getMonth(), 15, saved.getHours(), saved.getMinutes());
    expect(actions.updateInterviewAction).toHaveBeenCalledWith("birch", "i1", { at: expected.toISOString() });
  });

  it("saves a time typed just before Enter", async () => {
    const { user } = openPage();
    await user.click(editButton());
    const time = within(form()).getByLabelText("Time");
    await user.clear(time);
    await user.type(time, "09:30{Enter}");
    const saved = new Date(technical.at!);
    const expected = new Date(saved.getFullYear(), saved.getMonth(), saved.getDate(), 9, 30);
    expect(actions.updateInterviewAction).toHaveBeenCalledWith("birch", "i1", { at: expected.toISOString() });
  });

  it("saves on leaving the fields", async () => {
    const { user } = openPage();
    await user.click(editButton());
    await chooseOption(user, screen.getByLabelText(/^Category/), "People management");
    // A completed interview with no notes opens with its notes fields.
    await user.click(screen.getByLabelText("How it went"));
    expect(actions.updateInterviewAction).toHaveBeenCalledExactlyOnceWith("birch", "i1", {
      category: "people_management",
      title: "People management",
    });
  });

  it("refuses a cleared date, says why and sends nothing", async () => {
    const { user } = openPage();
    await user.click(editButton());
    await user.click(within(form()).getByRole("button", { name: /^Date, / }));
    await user.click(screen.getByRole("button", { name: "Clear" }));
    await user.click(within(form()).getByRole("button", { name: "Save" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Enter the date and time, or turn on Date TBD.");
    expect(within(form()).getByRole("button", { name: /^Date, / })).toHaveAttribute("aria-invalid", "true");
    expect(actions.updateInterviewAction).not.toHaveBeenCalled();
  });

  it("makes the interview Unscheduled with the Date TBD switch, which clears and disables the date and time", async () => {
    const { user } = openPage();
    await user.click(editButton());
    const tbd = within(form()).getByRole("switch", { name: "Date TBD" });
    expect(tbd).not.toBeChecked();
    await user.click(tbd);
    expect(within(form()).getByRole("button", { name: /^Date, / })).toBeDisabled();
    expect(within(form()).getByLabelText("Time")).toBeDisabled();
    await user.click(within(form()).getByRole("button", { name: "Save" }));

    expect(actions.updateInterviewAction).toHaveBeenCalledExactlyOnceWith("birch", "i1", { at: null, noDate: true });
    expect(await screen.findByText("Date TBD")).toBeInTheDocument();
    expect(screen.getByText("Upcoming · date TBD")).toBeInTheDocument();
  });

  it("shows an Unscheduled interview as Date TBD, and asks for both when the switch is turned off", async () => {
    const tbd = interview("i1", { application_id: "birch", title: "Leadership", at: null, completed: false, participants: [dana] });
    const { user } = openPage(tbd, application("birch", { company: "Birch", interviews: [tbd] }));
    expect(screen.getByText("Upcoming · date TBD")).toBeInTheDocument();
    expect(screen.getByText("Get ready")).toBeInTheDocument();

    await user.click(editButton());
    const toggle = within(form()).getByRole("switch", { name: "Date TBD" });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    await user.click(within(form()).getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the date and time, or turn on Date TBD.");
    expect(actions.updateInterviewAction).not.toHaveBeenCalled();

    await user.click(within(form()).getByRole("button", { name: /^Date, / }));
    await user.click(within(screen.getByRole("grid")).getByText("15"));
    await user.type(within(form()).getByLabelText("Time"), "10:00");
    await user.click(within(form()).getByRole("button", { name: "Save" }));
    expect(actions.updateInterviewAction).toHaveBeenCalledExactlyOnceWith("birch", "i1", { at: expect.stringMatching(/T/) });
  });

  describe("Add the date on an Unscheduled interview (BIG-320)", () => {
    const tbd = interview("i1", { application_id: "birch", title: "Leadership", at: null, completed: false, participants: [dana] });
    const app = application("birch", { company: "Birch", interviews: [tbd] });
    const addTheDate = () => openPage(tbd, app, true);

    it("opens Edit details with Date TBD off and the date ready to pick, still empty", () => {
      addTheDate();
      expect(within(form()).getByRole("switch", { name: "Date TBD" })).not.toBeChecked();
      expect(within(form()).getByRole("button", { name: "Date, Pick a date" })).toBeEnabled();
      // The time waits for a date, as the date and time picker always has it.
      expect(within(form()).getByLabelText("Time")).toHaveValue("");
    });

    it("saves a picked date and time, staying open while they're picked", async () => {
      // The picker opens on the current month, so the clock is fixed for the 15th to be in November.
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(2026, 10, 10, 12));
      try {
        const { user } = addTheDate();
        await user.click(within(form()).getByRole("button", { name: /^Date, / }));
        await user.click(within(screen.getByRole("grid")).getByText("15"));
        await user.type(within(form()).getByLabelText("Time"), "10:00");
        expect(actions.updateInterviewAction).not.toHaveBeenCalled();
        await user.click(within(form()).getByRole("button", { name: "Save" }));
        expect(actions.updateInterviewAction).toHaveBeenCalledExactlyOnceWith("birch", "i1", {
          at: new Date(2026, 10, 15, 10).toISOString(),
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it("asks for a date and time, or Date TBD, on Save with no date, and sends nothing", async () => {
      const { user } = addTheDate();
      await user.click(within(form()).getByRole("button", { name: "Save" }));
      expect(screen.getByRole("alert")).toHaveTextContent("Enter the date and time, or turn on Date TBD.");
      expect(actions.updateInterviewAction).not.toHaveBeenCalled();
    });

    it("leaves it Unscheduled on Cancel or Escape, and opens it with Date TBD on from Edit details", async () => {
      const { user } = addTheDate();
      await user.click(within(form()).getByRole("button", { name: "Cancel" }));
      expect(screen.getByText("Upcoming · date TBD")).toBeInTheDocument();
      await user.click(editButton());
      expect(within(form()).getByRole("switch", { name: "Date TBD" })).toBeChecked();
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("form")).not.toBeInTheDocument();
      expect(actions.updateInterviewAction).not.toHaveBeenCalled();
    });

    it("doesn't ask before leaving the page when nothing was picked", async () => {
      const { user } = addTheDate();
      const here = window.location.href;
      try {
        await user.click(screen.getByRole("link", { name: "Home" }));
        expect(screen.queryByRole("button", { name: "Keep editing" })).not.toBeInTheDocument();
      } finally {
        // Following the link moved the test page's address; the tests after this one start from here.
        window.history.replaceState(null, "", here);
      }
    });

    it("doesn't ask before leaving the page after a change typed and taken back (BIG-321)", async () => {
      const { user } = addTheDate();
      const here = window.location.href;
      try {
        const title = within(form()).getByRole("textbox", { name: /^Title/ });
        await user.type(title, "s");
        await user.type(title, "{Backspace}");
        await user.click(screen.getByRole("link", { name: "Home" }));
        expect(screen.queryByRole("button", { name: "Keep editing" })).not.toBeInTheDocument();
      } finally {
        window.history.replaceState(null, "", here);
      }
    });

    it("asks before leaving the page after a real change (BIG-321)", async () => {
      const { user } = addTheDate();
      await user.type(within(form()).getByRole("textbox", { name: /^Title/ }), "s");
      await user.click(screen.getByRole("link", { name: "Home" }));
      expect(await screen.findByRole("button", { name: "Keep editing" })).toBeInTheDocument();
    });
  });

  it("stays open on a tap on the disabled date, a label, or the Date TBD label, which flips the switch (BIG-320)", async () => {
    const tbd = interview("i1", { application_id: "birch", title: "Leadership", at: null, completed: false, participants: [dana] });
    const { user } = openPage(tbd, application("birch", { company: "Birch", interviews: [tbd] }));
    await user.click(editButton());
    await user.click(within(form()).getByRole("button", { name: /^Date, / }));
    await user.click(within(form()).getByText("Title", { selector: "label" }));
    expect(form()).toBeInTheDocument();
    await user.click(within(form()).getByText("Date TBD", { selector: "label" }));
    expect(within(form()).getByRole("switch", { name: "Date TBD" })).not.toBeChecked();
    expect(within(form()).getByRole("button", { name: /^Date, / })).toBeEnabled();
    expect(actions.updateInterviewAction).not.toHaveBeenCalled();
  });

  it("cancels an interview with the Cancelled switch, keeping its date, on an Active application (BIG-367)", async () => {
    const { user } = openPage(technical);
    await user.click(editButton());
    await user.click(within(form()).getByRole("switch", { name: "Cancelled" }));
    await user.click(within(form()).getByRole("button", { name: "Save" }));
    expect(actions.updateInterviewAction).toHaveBeenCalledExactlyOnceWith("birch", "i1", { cancelled: true });
    expect(await screen.findByText("Cancelled")).toBeInTheDocument();
  });

  it("offers Date TBD on a Closed application only while the interview is Cancelled (BIG-367)", async () => {
    const closed = application("birch", {
      company: "Birch",
      status: "closed",
      outcome: "no_offer",
      cause: "withdrawn",
      interviews: [technical],
    });
    const { user } = openPage(technical, closed);
    await user.click(editButton());
    expect(within(form()).queryByRole("switch", { name: "Date TBD" })).not.toBeInTheDocument();
    await user.click(within(form()).getByRole("switch", { name: "Cancelled" }));
    expect(within(form()).getByRole("switch", { name: "Date TBD" })).not.toBeChecked();
    await user.click(within(form()).getByRole("button", { name: "Save" }));
    expect(actions.updateInterviewAction).toHaveBeenCalledExactlyOnceWith("birch", "i1", { cancelled: true });
  });

  it("gives a Closed application's interview only a date in the past (BIG-222)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 10, 12));
    try {
      const closed = application("birch", {
        company: "Birch",
        status: "closed",
        outcome: "no_offer",
        cause: "rejected",
        interviews: [technical],
      });
      const { user } = openPage(technical, closed);
      await user.click(editButton());
      await user.click(within(form()).getByRole("button", { name: /^Date, / }));
      await user.click(within(screen.getByRole("grid")).getByText("15"));
      await user.click(within(form()).getByRole("button", { name: "Save" }));
      expect(screen.getByRole("alert")).toHaveTextContent("Enter a date and time in the past: the application is Closed.");
      expect(actions.updateInterviewAction).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows a Cancelled interview with no date as Cancelled and Date TBD, opening on its prep notes, and gives it a past date when turned off on a Closed application (BIG-367)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 28, 12));
    try {
      const never = interview("i1", {
        application_id: "birch",
        title: "Leadership",
        at: null,
        cancelled: true,
        completed: false,
        participants: [dana],
      });
      const closed = application("birch", {
        company: "Birch",
        status: "closed",
        outcome: "no_offer",
        cause: "withdrawn",
        interviews: [never],
      });
      const { user } = openPage(never, closed);
      expect(screen.getAllByText("Cancelled").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Date TBD").length).toBeGreaterThan(0);
      expect(screen.queryByText("Get ready")).not.toBeInTheDocument();
      expect(screen.queryByText("How did it go?")).not.toBeInTheDocument();
      expect(screen.getByText("No interview notes yet.")).toBeInTheDocument();
      const [first] = screen.getAllByRole("heading", { level: 2 });
      expect(first).toHaveTextContent("Prep notes");

      await user.click(editButton());
      expect(within(form()).getByRole("switch", { name: "Date TBD" })).toBeChecked();
      const toggle = within(form()).getByRole("switch", { name: "Cancelled" });
      expect(toggle).toBeChecked();
      await user.click(toggle);
      // It took place, so Date TBD goes and the date is asked for.
      expect(within(form()).queryByRole("switch", { name: "Date TBD" })).not.toBeInTheDocument();
      await user.click(within(form()).getByRole("button", { name: /^Date, / }));
      await user.click(within(screen.getByRole("grid")).getByText("15"));
      await user.type(within(form()).getByLabelText("Time"), "10:00");
      await user.click(within(form()).getByRole("button", { name: "Save" }));
      expect(actions.updateInterviewAction).toHaveBeenCalledExactlyOnceWith("birch", "i1", {
        cancelled: false,
        at: new Date(2026, 10, 15, 10).toISOString(),
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("turns Cancelled off on an Active application back to its date's status, keeping Date TBD (BIG-367)", async () => {
    const tbd = interview("i1", {
      application_id: "birch",
      title: "Leadership",
      at: null,
      cancelled: true,
      completed: false,
      participants: [dana],
    });
    const { user } = openPage(tbd, application("birch", { company: "Birch", interviews: [tbd] }));
    await user.click(editButton());
    await user.click(within(form()).getByRole("switch", { name: "Cancelled" }));
    expect(within(form()).getByRole("switch", { name: "Date TBD" })).toBeChecked();
    await user.click(within(form()).getByRole("button", { name: "Save" }));
    expect(actions.updateInterviewAction).toHaveBeenCalledExactlyOnceWith("birch", "i1", { cancelled: false });
  });

  it("puts back the saved category, title and date on Escape, without saving", async () => {
    const { user } = openPage();
    await user.click(editButton());
    await chooseOption(user, screen.getByLabelText(/^Category/), "People management");
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Round 1 · Technical" })).toBeInTheDocument();
    expect(actions.updateInterviewAction).not.toHaveBeenCalled();
    await waitFor(() => expect(editButton()).toHaveFocus());
  });

  it("puts them back on Cancel too", async () => {
    const { user } = openPage();
    await user.click(editButton());
    await chooseOption(user, screen.getByLabelText(/^Category/), "People management");
    await user.click(within(form()).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { level: 1, name: "Round 1 · Technical" })).toBeInTheDocument();
    expect(actions.updateInterviewAction).not.toHaveBeenCalled();
  });

  it("closes only the date picker on Escape inside it", async () => {
    const { user } = openPage();
    await user.click(editButton());
    await user.click(within(form()).getByRole("button", { name: /^Date, / }));
    expect(screen.getByRole("grid")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("grid")).not.toBeInTheDocument());
    expect(form()).toBeInTheDocument();
  });

  it("asks before leaving the page with a change not yet saved", async () => {
    const { user } = openPage();
    // The save on leaving the fields hangs, so the change is still unsaved when the link is followed.
    vi.mocked(actions.updateInterviewAction).mockReturnValue(new Promise(() => {}));
    await user.click(editButton());
    await chooseOption(user, screen.getByLabelText(/^Category/), "People management");
    await user.click(screen.getByRole("link", { name: "Home" }));
    expect(await screen.findByRole("button", { name: "Keep editing" })).toHaveFocus();
  });

  it("holds Delete interview in ⋯, which asks first, and no card holds it", async () => {
    const { user } = openPage();
    expect(screen.queryByRole("button", { name: "Delete interview" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "More actions, Technical" }));
    expect(screen.queryByRole("menuitem", { name: "Edit details" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Delete interview" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete interview?" });
    expect(actions.deleteInterviewAndLeaveAction).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(actions.deleteInterviewAndLeaveAction).toHaveBeenCalledWith("birch", "i1");
  });

  it("keeps the interview when the delete dialog is cancelled, with focus back on ⋯", async () => {
    const { user } = openPage();
    const more = screen.getByRole("button", { name: "More actions, Technical" });
    await user.click(more);
    await user.click(screen.getByRole("menuitem", { name: "Delete interview" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(actions.deleteInterviewAndLeaveAction).not.toHaveBeenCalled();
    expect(more).toHaveFocus();
  });

  it("moves Edit details into ⋯ on a phone", async () => {
    wide = false;
    const { user } = openPage();
    await user.click(screen.getByRole("button", { name: "More actions, Technical" }));
    await user.click(screen.getByRole("menuitem", { name: "Edit details" }));
    expect(form()).toBeInTheDocument();
    expect(screen.getByLabelText(/^Category/)).toHaveFocus();
  });

  it("outlines this interview on the strip, with every segment linking to its page", async () => {
    const first = interview("i0", {
      application_id: "birch",
      category: "recruiter",
      title: "Recruiter Screen",
      at: "2026-10-20T15:00:00Z",
    });
    const last = interview("i2", {
      application_id: "birch",
      category: "people_management",
      title: "Leadership",
      completed: false,
      at: new Date(Date.now() + 3 * 86_400_000).toISOString(),
    });
    openPage(technical, application("birch", { company: "Birch", interviews: [first, technical, last] }));
    const segments = within(screen.getByRole("list", { name: "Interviews by date" })).getAllByRole("link");
    expect(segments.map((link) => link.getAttribute("href"))).toEqual([
      "/applications/birch/interviews/i0",
      "/applications/birch/interviews/i1",
      "/applications/birch/interviews/i2",
    ]);
    expect(segments.map((link) => link.getAttribute("aria-current"))).toEqual([null, "page", null]);
    expect(await screen.findByRole("link", { name: /^Round 2 · This interview · / })).toHaveAttribute("aria-current", "page");
    // The phone's line: where this one falls and a link to the next.
    expect(screen.getByText("Round 2 of 3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Next: R3 · Leadership →" })).toHaveAttribute("href", "/applications/birch/interviews/i2");
  });

  it("has no link to a next interview on the last one", () => {
    openPage();
    expect(screen.getByText("Round 1 of 1")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Next:/ })).not.toBeInTheDocument();
  });
});
