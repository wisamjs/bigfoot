import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, screen, waitFor, within } from "storybook/test";
import { deleteInterviewAndLeaveAction, updateInterviewAction } from "@/app/applications/actions";
import { prepLookBack, takeawayShowsOn } from "@/lib/applications";
import { application, interview } from "@/test/applications";
import { expectBigfootClear } from "@/test/art";
import { InterviewEditor } from "@/features/applications/interview-editor/interview-editor";
import { on } from "@/test/pages";
import { UnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";

// Dates are counted from today. Server Actions are mocked
// (src/app/applications/__mocks__/actions.ts) and succeed unless a story says otherwise.
/** `days` from the stories' fixed today (NOW) at `hour`:00 local time; negative is past. */
const daysFromNow = (days: number, hour = 15) => on(days, hour);

const lumen = application("lumen", {
  company: "Lumen Bio",
  title: "Engineering Manager, ML Platform",
  is_waiting: false,
  waiting_since: null,
  interviews: [
    interview("screen", {
      application_id: "lumen",
      category: "recruiter",
      title: "Recruiter Screen",
      at: daysFromNow(-17, 10),
      how_it_went: "Quick walkthrough of my last team.",
    }),
    interview("manager", {
      application_id: "lumen",
      category: "hiring_manager",
      title: "Hiring Manager",
      at: daysFromNow(-10, 11),
      what_they_asked:
        "Tell me about a time you had to let someone go.\nHow do you decide what your team does not build?\nWhat does a good first 90 days look like here?",
      how_it_went:
        "Dug into how I handle underperformance and how I split time between hands-on work and people work. The incident story landed well: clear timeline, what I changed after.\n\nRambled on the roadmap question.",
      takeaway: "Lead with the decision, then the trade-off, then what I would measure.",
    }),
    interview("deep-dive", {
      application_id: "lumen",
      category: "project_deep_dive",
      title: "Technical Deep-Dive",
      at: daysFromNow(2, 11),
      completed: false,
    }),
    interview("leadership", {
      application_id: "lumen",
      category: "people_management",
      title: "Leadership",
      at: daysFromNow(9, 13),
      completed: false,
    }),
  ],
});
const [, completed, upcoming] = lumen.interviews;

// Other applications: Tilth Agritech has a Hiring Manager tomorrow, so Lumen Bio's Hiring Manager
// takeaway shows on its prep too; Fernway Health, rejected, had a Technical Deep-Dive with a takeaway.
const tilth = application("tilth", {
  company: "Tilth Agritech",
  is_waiting: false,
  waiting_since: null,
  interviews: [
    interview("tilth-manager", {
      application_id: "tilth",
      category: "hiring_manager",
      title: "Hiring Manager",
      at: daysFromNow(1, 10),
      completed: false,
    }),
  ],
});
const fernway = application("fernway", {
  company: "Fernway Health",
  status: "closed",
  outcome: "no_offer",
  cause: "rejected",
  is_waiting: false,
  interviews: [
    interview("fernway-dive", {
      application_id: "fernway",
      category: "project_deep_dive",
      title: "Technical Deep-Dive",
      at: daysFromNow(-30, 14),
      takeaway: "Draw the system before talking through it.",
    }),
  ],
});
const everyApplication = [lumen, tilth, fernway];
const empty = { what_they_asked: null, how_it_went: null, takeaway: null };
/** Bigfoot in an empty notes card: "notebook" in prep notes, "writing" in interview notes. */
const art = (canvasElement: HTMLElement, name: "notebook" | "writing") =>
  canvasElement.querySelector<HTMLImageElement>(`img[src*="bigfoot-${name}"]`);

const meta = {
  component: InterviewEditor,
  args: { app: lumen, interview: completed },
  // The page puts the editor inside UnsavedChanges.
  decorators: [
    (Story) => (
      <main>
        <UnsavedChanges>{Story()}</UnsavedChanges>
      </main>
    ),
  ],
} satisfies Meta<typeof InterviewEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Completed: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByText("Completed · 10 days ago")).toBeVisible();
    // Notes written: no Bigfoot.
    await expect(art(canvasElement, "writing")).not.toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: /^Round \d · This interview · / })).toHaveAttribute("aria-current", "page");
    // The foot links to the Rounds either side.
    const rounds = canvas.getByRole("navigation", { name: "Other rounds" });
    await expect(within(rounds).getByRole("link", { name: "Previous: Round 1 · Recruiter Screen" })).toHaveAttribute(
      "href",
      "/applications/lumen/interviews/screen",
    );
    await expect(within(rounds).getByRole("link", { name: "Next: Round 3 · Technical Deep-Dive" })).toBeVisible();
    const takeaway = canvas.getByRole("region", { name: "Takeaway for next time" });
    await expect(takeaway).toHaveTextContent("Lead with the decision");
    const notes = canvas.getByRole("region", { name: "Interview notes" });
    await expect(within(notes).getByText(/Rambled on the roadmap question/)).toBeVisible();
    await expect(within(notes).getAllByRole("listitem")).toHaveLength(3);
    await expect(within(notes).getByRole("list", { name: "They asked" })).toBeVisible();
    // A card's Edit is the icon-only EditButton: named, with no visible text.
    await expect(within(notes).getByRole("button", { name: "Edit interview notes" })).toHaveTextContent("");
    await expect(canvas.queryByRole("textbox")).not.toBeInTheDocument();
  },
};

export const TakeawayShowsOnPrep: Story = {
  args: { showsOn: takeawayShowsOn(everyApplication, lumen, completed) },
  play: async ({ canvas }) => {
    const takeaway = canvas.getByRole("region", { name: "Takeaway for next time" });
    const links = await within(takeaway).findAllByRole("link");
    await expect(links.map((link) => link.textContent)).toEqual([
      "Shows on Round 3 · Technical Deep-Dive, in 2 days",
      "Shows on your next Hiring manager: Tilth Agritech, tomorrow",
    ]);
    await expect(links[0]).toHaveAttribute("href", "/applications/lumen/interviews/deep-dive");
  },
};

export const Upcoming: Story = {
  args: { interview: upcoming },
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByText("Upcoming · in 2 days")).toBeVisible();
    await expect(canvas.getByText(/^Get ready for /)).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Add prep notes" })).toBeVisible();
    const notes = canvas.getByRole("region", { name: "Interview notes" });
    await expect(within(notes).getByText("Interview notes open once it’s over.")).toBeVisible();
    await expect(within(notes).queryByRole("button")).not.toBeInTheDocument();
    await expect(art(canvasElement, "notebook")).toBeInTheDocument();
    await expect(art(canvasElement, "writing")).not.toBeInTheDocument();
  },
};

export const UpcomingPhone: Story = {
  args: { interview: upcoming },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByText("Upcoming · in 2 days")).toBeVisible();
    await expect(canvas.getByText("Interview notes open once it’s over.")).toBeVisible();
    await expectBigfootClear(canvasElement, "bigfoot-notebook");
  },
};

export const UpcomingWithTakeaways: Story = {
  args: { interview: upcoming, lookBack: prepLookBack(everyApplication, lumen, upcoming) },
  play: async ({ canvas }) => {
    const prep = canvas.getByRole("region", { name: "Prep notes" });
    const takeaways = within(within(prep).getByRole("list", { name: "Takeaways for this interview" })).getAllByRole("listitem");
    await expect(takeaways).toHaveLength(2);
    await expect(await within(takeaways[0]).findByText(/^[A-Z][a-z]{2} \d+$/)).toBeVisible();
    await expect(takeaways[0]).toHaveTextContent("Lead with the decision, then the trade-off, then what I would measure.");
    await expect(takeaways[1]).toHaveTextContent("From your last Project deep-dive · Fernway Health");
    await expect(within(within(prep).getByRole("list", { name: "They asked last time" })).getAllByRole("listitem")).toHaveLength(3);
    await expect(within(prep).getByRole("button", { name: "Add prep notes" })).toBeVisible();
  },
};

export const UpcomingWithPrepNotes: Story = {
  args: {
    interview: { ...upcoming, prep_notes: "Review the caching chapter.\n\n- Draw the diagram first\n- Ask about the on-call rotation" },
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(art(canvasElement, "notebook")).not.toBeInTheDocument();
    await expect(art(canvasElement, "writing")).not.toBeInTheDocument();
    const headings = canvas.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    await expect(headings).toEqual(["Prep notes"]);
    await expect(canvas.getByText("Interview notes open once it’s over.")).toBeVisible();
    await expect(within(canvas.getByRole("region", { name: "Prep notes" })).getAllByRole("listitem")).toHaveLength(2);
    await expect(canvas.getByRole("button", { name: "Edit prep notes" })).toBeVisible();
  },
};

export const UpcomingWithRecord: Story = {
  args: {
    interview: upcoming,
    record: {
      category: upcoming.category,
      passRate: { category: upcoming.category, passed: 1, known: 5 },
      questions: [{ text: "Walk us through a system you designed", times: 3, companies: 2, categories: [upcoming.category] }],
    },
  },
  play: async ({ canvas }) => {
    const record = canvas.getByRole("region", { name: /^Your .+ rounds Passed 1 of 5$/ });
    await expect(within(record).getByRole("listitem")).toHaveTextContent("Walk us through a system you designed3 times");
    await expect(canvas.getByRole("region", { name: "Prep notes" })).toBeVisible();
  },
};

export const CompletedWithoutRecord: Story = {
  args: { record: UpcomingWithRecord.args!.record },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Completed · 10 days ago")).toBeVisible();
    await expect(canvas.queryByRole("region", { name: /^Your .+ rounds/ })).not.toBeInTheDocument();
  },
};

export const UpcomingLater: Story = {
  args: { interview: lumen.interviews[3] },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(/^Get ready for [A-Z][a-z]{2} \d+$/)).toBeVisible();
  },
};

export const WritingPrepNotes: Story = {
  args: { interview: upcoming },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add prep notes" }));
    const field = canvas.getByRole("textbox", { name: "Prep notes" });
    await waitFor(() => expect(field).toHaveFocus());
    await userEvent.keyboard("Review caching.");
    await userEvent.tab();
    await waitFor(() => expect(updateInterviewAction).toHaveBeenCalledWith("lumen", upcoming.id, { prep_notes: "Review caching." }));
    await expect(await canvas.findByText("Saved")).toBeVisible();
  },
};

export const CompletedWithPrepNotes: Story = {
  args: {
    interview: {
      ...completed,
      prep_notes: "Review the caching chapter.\nDraw the diagram first.\nAsk about the on-call rotation.\nBring the take-home.",
    },
  },
  play: async ({ canvas, userEvent }) => {
    const headings = canvas.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    await expect(headings).toEqual(["Takeaway for next time", "Interview notes", "Prep notes"]);
    const prep = canvas.getByRole("region", { name: "Prep notes" });
    await expect(prep).not.toHaveTextContent("on-call");
    await userEvent.click(within(prep).getByRole("button", { name: "Show prep notes" }));
    await expect(prep).toHaveTextContent("Bring the take-home.");
    await expect(within(prep).getByRole("button", { name: "Hide prep notes" })).toHaveAttribute("aria-expanded", "true");
  },
};

export const CompletedWithoutPrepNotes: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("region", { name: "Prep notes" })).not.toBeInTheDocument();
  },
};

export const EditingPrepNotes: Story = {
  args: { interview: { ...completed, prep_notes: "Review the caching chapter." } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show prep notes" }));
    await userEvent.click(canvas.getByRole("button", { name: "Edit prep notes" }));
    await waitFor(() => expect(canvas.getByRole("textbox", { name: "Prep notes" })).toHaveFocus());
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await expect(canvas.queryByRole("textbox")).not.toBeInTheDocument();
    await waitFor(() => expect(canvas.getByRole("button", { name: "Edit prep notes" })).toHaveFocus());
  },
};

export const JustFinished: Story = {
  args: { interview: { ...completed, ...empty } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Just finished · write it down while it’s fresh")).toBeVisible();
    await expect(canvas.getByRole("heading", { level: 2, name: "How did it go?" })).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "What they asked" })).toHaveAttribute("placeholder", "One question per line");
    // How it went formats as it's written: its placeholder sits on its empty first paragraph.
    await waitFor(() =>
      expect(within(canvas.getByRole("textbox", { name: "How it went" })).getByText("", { selector: "p" })).toHaveAttribute(
        "data-placeholder",
        "What landed, what didn't",
      ),
    );
    await expect(canvas.getByRole("textbox", { name: "Takeaway for next time" })).toHaveAttribute(
      "placeholder",
      "One thing to do differently",
    );
    await expect(canvas.getByRole("textbox", { name: "What they asked" })).not.toHaveFocus();
  },
};

export const ClosedWithoutNotes: Story = {
  args: { interview: { ...completed, ...empty } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(art(canvasElement, "writing")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await expect(canvas.getByText("No interview notes yet.")).toBeVisible();
    await expect(art(canvasElement, "writing")).toBeInTheDocument();
  },
};

export const Editing: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit interview notes" }));
    await expect(canvas.getByRole("textbox", { name: "What they asked" })).toHaveFocus();
    await expect(await canvas.findByText("Rambled on the roadmap question.")).toBeVisible();
    await expect(canvas.getByRole("toolbar", { name: "Formatting" })).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "Takeaway for next time" })).toHaveValue(completed.takeaway);
    await expect(canvas.queryByRole("region", { name: "Takeaway for next time" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await expect(canvas.queryByRole("textbox")).not.toBeInTheDocument();
    await waitFor(() => expect(canvas.getByRole("button", { name: "Edit interview notes" })).toHaveFocus());
  },
};

export const FormattedNotes: Story = {
  args: {
    interview: {
      ...completed,
      how_it_went:
        "# Round one\n\n**Strong** on the *incident story*, <u>weak</u> on the roadmap.\n\n## Follow up\n\n1. Send a thank-you\n2. Ask about on-call\n\n- Bring numbers\n- Draw first",
    },
  },
  play: async ({ canvas }) => {
    const notes = canvas.getByRole("region", { name: "Interview notes" });
    await expect(within(notes).getByRole("heading", { level: 3, name: "Round one" })).toBeVisible();
    await expect(within(notes).getByRole("heading", { level: 3, name: "Follow up" })).toBeVisible();
    await expect(within(notes).getByText("Strong").tagName).toBe("STRONG");
    await expect(within(notes).getByText("weak").tagName).toBe("U");
    await expect(within(notes).getAllByRole("list")[0].tagName).toBe("OL");
  },
};

export const WritingFormattedNotes: Story = {
  args: { interview: { ...completed, ...empty } },
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "How it went" });
    // keyboard, not type: type clicks the field first, which would move the caret and drop Bold.
    await userEvent.click(field);
    await userEvent.click(canvas.getByRole("button", { name: "Large title" }));
    await userEvent.keyboard("Round one{Enter}");
    await userEvent.click(canvas.getByRole("button", { name: "Bold" }));
    await expect(canvas.getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard("Strong");
    await userEvent.click(canvas.getByRole("button", { name: "Bold" }));
    await userEvent.keyboard(" start{Enter}- Send a thank-you");
    await expect(canvas.getByRole("button", { name: "Bulleted list" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.tab();
    await waitFor(() =>
      expect(updateInterviewAction).toHaveBeenLastCalledWith("lumen", completed.id, {
        how_it_went: "# Round one\n\n**Strong** start\n\n- Send a thank-you",
      }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    const notes = canvas.getByRole("region", { name: "Interview notes" });
    await expect(within(notes).getByRole("heading", { level: 3, name: "Round one" })).toBeVisible();
    await expect(within(notes).getByText("Strong").tagName).toBe("STRONG");
    await expect(within(notes).getByRole("listitem")).toHaveTextContent("Send a thank-you");
  },
};

export const SaveNotes: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit interview notes" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Takeaway for next time" }), " Fast.");
    await userEvent.tab();
    await waitFor(() =>
      expect(updateInterviewAction).toHaveBeenCalledWith("lumen", completed.id, {
        takeaway: `${completed.takeaway} Fast.`,
      }),
    );
    await expect(await canvas.findByText("Saved")).toBeVisible();
  },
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
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await expect(canvas.getByRole("textbox", { name: "How it went" })).toHaveFocus();
  },
};

export const ClosedApplication: Story = {
  args: { app: { ...lumen, status: "closed", outcome: "no_offer", cause: "rejected" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Closed · Rejected")).toBeVisible();
    await expect(await canvas.findByText("Completed · 10 days ago")).toBeVisible();
  },
};

export const Phone: Story = {
  args: { interview: lumen.interviews[2] },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Round 3 of 4")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Next: R4 · Leadership →" })).toBeVisible();
    // The foot's links shorten to "R2 · …" on a phone.
    await expect(canvas.getByRole("link", { name: "Previous: R2 · Hiring Manager" })).toBeVisible();
    // Hidden below sm, so it is out of the accessibility tree.
    await expect(canvas.queryByRole("button", { name: "Edit details" })).not.toBeInTheDocument();
  },
};

export const Delete: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^More actions/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete interview" }));
    const dialog = await screen.findByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await expect(deleteInterviewAndLeaveAction).not.toHaveBeenCalled();
  },
};

export const LongText: Story = {
  args: {
    showsOn: takeawayShowsOn(everyApplication, lumen, completed),
    interview: {
      ...completed,
      takeaway: "Write the decision, the trade-off and the measure on a card before the call, and read it aloud once.",
      how_it_went:
        "A very long first line of interview notes that goes on and on past the edge of the field so it has to wrap onto the next line and then some more.\n\nThen a second paragraph with follow-ups: thank-you email, send the take-home by Friday, ask about the team’s on-call rotation.",
    },
  },
};

// Lumen Bio with a long takeaway and a long question behind its Technical Deep-Dive.
const longLumen = {
  ...lumen,
  interviews: lumen.interviews.map((i) =>
    i.id === "manager"
      ? {
          ...i,
          takeaway: "Write the decision, the trade-off and the measure on a card before the call, and read it aloud once.",
          what_they_asked:
            "Walk me through the most complicated cross-team migration you have led, including how you kept every stakeholder informed along the way?",
        }
      : i,
  ),
};

export const UpcomingLongText: Story = {
  args: {
    app: longLumen,
    interview: upcoming,
    lookBack: prepLookBack(
      [longLumen, tilth, { ...fernway, company: "Northern Lights Software Engineering Co-operative of British Columbia" }],
      longLumen,
      upcoming,
    ),
  },
};
