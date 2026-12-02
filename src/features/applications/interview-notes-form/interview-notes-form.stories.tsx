import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, waitFor, within } from "storybook/test";
import { updateInterviewAction } from "@/app/applications/actions";
import { useSaveStatus } from "@/hooks/use-save-status";
import type { Interview, PrepLookBack, PrepTakeaway } from "@/lib/applications";
import { interviewErrors, isValid } from "@/lib/validation";
import { interview } from "@/test/applications";
import { on } from "@/test/pages";
import { InterviewNotesForm, PrepNotesForm, type NotesFieldName } from "@/features/applications/interview-notes-form/interview-notes-form";

// The interview page's two notes cards, each saving a field as it's left, as the interview editor
// wires them. Server Actions are mocked (src/app/applications/__mocks__/actions.ts) and succeed
// unless a story says otherwise.

/** The interview notes card or the prep notes card, with the trackers and saves the editor gives it. */
function Notes({
  card,
  interview: shown,
  upcoming = false,
  lookBack,
  showsOn,
}: {
  card: "interview" | "prep";
  interview: Interview;
  upcoming?: boolean;
  lookBack?: PrepLookBack;
  showsOn?: PrepTakeaway[];
}) {
  const trackers = { what_they_asked: useSaveStatus(), how_it_went: useSaveStatus(), takeaway: useSaveStatus() };
  const prep = useSaveStatus();
  const save = (field: NotesFieldName, tracker: ReturnType<typeof useSaveStatus>) => (value: string | null) => {
    const changes = { [field]: value };
    const problems = interviewErrors(changes);
    if (!isValid(problems)) return { problem: problems[field], sent: null };
    return { problem: undefined, sent: tracker.run(() => updateInterviewAction("lumen", shown.id, changes)) };
  };
  return card === "interview" ? (
    <InterviewNotesForm
      interview={shown}
      upcoming={upcoming}
      trackers={trackers}
      onSave={(field, value) => save(field, trackers[field])(value)}
      showsOn={showsOn}
    />
  ) : (
    <PrepNotesForm interview={shown} upcoming={upcoming} tracker={prep} onSave={save("prep_notes", prep)} lookBack={lookBack} />
  );
}

const manager = interview("manager", {
  application_id: "lumen",
  category: "hiring_manager",
  title: "Hiring Manager",
  at: on(-10, 11),
  what_they_asked: "Tell me about a time you had to let someone go.\nHow do you decide what your team does not build?",
  how_it_went: "Dug into how I handle underperformance. The incident story landed well.\n\nRambled on the roadmap question.",
  takeaway: "Lead with the decision, then the trade-off, then what I would measure.",
});
const empty = { what_they_asked: null, how_it_went: null, takeaway: null };
const deepDive = interview("deep-dive", {
  application_id: "lumen",
  category: "project_deep_dive",
  title: "Technical Deep-Dive",
  at: on(2, 11),
  completed: false,
});
const PREP = "Review the caching chapter.\nDraw the diagram first.\nAsk about the on-call rotation.\nBring the take-home.";

const meta = {
  component: Notes,
  args: { card: "interview", interview: manager },
  decorators: [(Story) => <main className="max-w-3xl">{Story()}</main>],
} satisfies Meta<typeof Notes>;

export default meta;
type Story = StoryObj<typeof meta>;

// Interview notes.

export const Read: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "Takeaway for next time" })).toHaveTextContent("Lead with the decision");
    const notes = canvas.getByRole("region", { name: "Interview notes" });
    await expect(within(notes).getByRole("list", { name: "They asked" })).toBeVisible();
    await expect(within(notes).getByText(/Rambled on the roadmap question/)).toBeVisible();
    await expect(within(notes).getByRole("button", { name: "Edit interview notes" })).toBeVisible();
    await expect(canvas.queryByRole("textbox")).not.toBeInTheDocument();
  },
};

export const Edited: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit interview notes" }));
    await expect(canvas.getByRole("textbox", { name: "What they asked" })).toHaveFocus();
    await expect(canvas.getByRole("toolbar", { name: "Formatting" })).toBeVisible();
    await userEvent.type(canvas.getByRole("textbox", { name: "Takeaway for next time" }), " Fast.");
    await userEvent.tab();
    await waitFor(() => expect(updateInterviewAction).toHaveBeenCalledWith("lumen", "manager", { takeaway: `${manager.takeaway} Fast.` }));
    await expect(await canvas.findByText("Saved")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: "Edit interview notes" })).toHaveFocus());
  },
};

export const JustFinished: Story = {
  args: { interview: { ...manager, ...empty } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "How did it go?" })).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "What they asked" })).toHaveAttribute("placeholder", "One question per line");
    await expect(canvas.getByRole("textbox", { name: "Takeaway for next time" })).toBeVisible();
    // Opened by arriving, not by a press: nothing takes focus.
    await expect(canvas.getByRole("textbox", { name: "What they asked" })).not.toHaveFocus();
  },
};

export const JustFinishedPhone: Story = {
  ...JustFinished,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

export const SaveFails: Story = {
  beforeEach: () => {
    mocked(updateInterviewAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit interview notes" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "How it went" }), "!");
    await userEvent.tab();
    await expect(await canvas.findByText(/Couldn’t reach Bigfoot’s server/)).toBeVisible();
    // Done keeps the fields open on a failed save, at the field that failed.
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await expect(canvas.getByRole("textbox", { name: "How it went" })).toHaveFocus();
  },
};

export const NoNotesYet: Story = {
  args: { interview: { ...manager, ...empty } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await expect(canvas.getByText("No interview notes yet.")).toBeVisible();
  },
};

export const BeforeItsOver: Story = {
  args: { interview: deepDive, upcoming: true },
  play: async ({ canvas }) => {
    const notes = canvas.getByRole("region", { name: "Interview notes" });
    await expect(within(notes).getByText("Interview notes open once it’s over.")).toBeVisible();
    await expect(within(notes).queryByRole("button")).not.toBeInTheDocument();
  },
};

export const LongText: Story = {
  args: {
    interview: {
      ...manager,
      takeaway: "Write the decision, the trade-off and the measure on a card before the call, and read it aloud once.",
      how_it_went:
        "A very long first line of interview notes that goes on and on past the edge of the field so it has to wrap onto the next line and then some more.\n\nThen a second paragraph with follow-ups: thank-you email, send the take-home by Friday, ask about the team’s on-call rotation.",
    },
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

// Prep notes.

export const PrepNotesAhead: Story = {
  args: { card: "prep", interview: deepDive, upcoming: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Before")).toBeVisible();
    await expect(canvas.getByText(/^Get ready for /)).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Add prep notes" })).toBeVisible();
  },
};

export const PrepNotesWriting: Story = {
  args: { card: "prep", interview: deepDive, upcoming: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add prep notes" }));
    await waitFor(() => expect(canvas.getByRole("textbox", { name: "Prep notes" })).toHaveFocus());
    await userEvent.keyboard("Review caching.");
    await userEvent.tab();
    await waitFor(() => expect(updateInterviewAction).toHaveBeenCalledWith("lumen", "deep-dive", { prep_notes: "Review caching." }));
    await expect(await canvas.findByText("Saved")).toBeVisible();
  },
};

export const PrepNotesFolded: Story = {
  args: { card: "prep", interview: { ...manager, prep_notes: PREP } },
  play: async ({ canvas }) => {
    const prep = canvas.getByRole("region", { name: "Prep notes" });
    await expect(prep).toHaveTextContent("Draw the diagram first.");
    await expect(prep).not.toHaveTextContent("on-call");
    await expect(within(prep).getByRole("button", { name: "Show prep notes" })).toHaveAttribute("aria-expanded", "false");
    // Edit waits until they're open in full.
    await expect(within(prep).queryByRole("button", { name: "Edit prep notes" })).not.toBeInTheDocument();
  },
};

export const PrepNotesOpen: Story = {
  args: PrepNotesFolded.args,
  play: async ({ canvas, userEvent }) => {
    const prep = canvas.getByRole("region", { name: "Prep notes" });
    await userEvent.click(within(prep).getByRole("button", { name: "Show prep notes" }));
    await expect(prep).toHaveTextContent("Bring the take-home.");
    await expect(within(prep).getByRole("button", { name: "Hide prep notes" })).toHaveAttribute("aria-expanded", "true");
    await expect(within(prep).getByRole("button", { name: "Edit prep notes" })).toBeVisible();
  },
};

export const PrepNotesNoneAfter: Story = {
  args: { card: "prep", interview: manager },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("region", { name: "Prep notes" })).not.toBeInTheDocument();
  },
};
