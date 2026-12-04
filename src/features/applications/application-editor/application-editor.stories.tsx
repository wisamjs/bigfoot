import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, waitFor, within } from "storybook/test";
import * as actions from "@/app/applications/actions";
import { prepLookBack } from "@/lib/applications";
import { thisProcess } from "@/lib/reports";
import { application, interview, NO_HISTORY, posting } from "@/test/applications";
import { expectCtaLinkBelowButtons, expectLabelsFit, visibleLink } from "@/test/phone-buttons";
import { dayOf, on } from "@/test/pages";
import { ApplicationEditor, PostingEditor } from "@/features/applications/application-editor/application-editor";

// The application page under its "← Home" link. Dates are counted from today, so
// "in 2 days" reads as it would on the page. Server Actions are mocked
// (src/app/applications/__mocks__/actions.ts) and succeed unless a story says otherwise.
/** `days` from the stories' fixed today (NOW) at `hour`:00 local time; negative is past. */
const daysFromNow = (days: number, hour = 15) => on(days, hour);
const appliedDaysAgo = (days: number) => dayOf(-days);

const lumen = application("lumen", {
  company: "Lumen Bio",
  title: "Engineering Manager, ML Platform",
  location: "hybrid",
  office_days: 3,
  salary: "$210k–$240k",
  posting_url: "https://lumenbio.example/careers/em-ml-platform",
  applied_on: appliedDaysAgo(26),
  is_waiting: false,
  waiting_since: null,
  interviews: [
    interview("screen", {
      application_id: "lumen",
      category: "recruiter",
      title: "Recruiter Screen",
      at: daysFromNow(-17, 10),
      how_it_went:
        "Quick walkthrough of my last team and how I ran quarterly planning. Two squads, 11 engineers, reporting to the Director of Platform. Band lines up with what I asked for.\n\nNext: hiring manager.",
    }),
    interview("manager", {
      application_id: "lumen",
      category: "hiring_manager",
      title: "Hiring Manager",
      at: daysFromNow(-10, 11),
      what_they_asked:
        "Tell me about a time you had to let someone go.\nHow do you decide what your team does not build?\nWhat does a good first 90 days look like here?",
      how_it_went:
        "Dug into how I handle underperformance and how I split time between hands-on work and people work. The incident story landed well.\n\nRambled on the roadmap question. Next time: lead with the decision, then the trade-off.",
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

/** Lumen Bio, Rejected the day before yesterday: its two completed interviews, the screen with a takeaway too. */
const rejected = {
  ...lumen,
  status: "closed" as const,
  outcome: "no_offer" as const,
  cause: "rejected" as const,
  closed_on: appliedDaysAgo(2),
  outcome_note: "They went with an internal candidate.",
  interviews: lumen.interviews
    .filter((i) => i.completed)
    .map((i) => (i.id === "screen" ? { ...i, takeaway: "Ask the recruiter about internal candidates early." } : i)),
};

/** Today in the viewer's time zone, as the closed date the Close dialog sends. */
const todayLocal = () => dayOf(0);

const quillon = application("quillon", {
  company: "Quillon Learning",
  title: "Senior Engineering Manager",
  location: "remote",
  salary: "$190k",
  posting_url: "https://quillon.example/jobs/1",
  applied_on: appliedDaysAgo(5),
  waiting_since: appliedDaysAgo(5),
});

// Another application with a Technical Deep-Dive behind it, for the next up card's second takeaway.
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
const lookBack = prepLookBack([lumen, fernway], lumen, lumen.interviews[2]);

/** The strip's segments drawn in a colour: a completed interview's is green, or grey once Closed. */
function completedBars(canvas: ReturnType<typeof within>, colour: string) {
  return within(canvas.getByRole("list", { name: "Interviews by date" }))
    .getAllByRole("listitem")
    .filter((segment) => segment.firstElementChild?.firstElementChild?.firstElementChild?.classList.contains(colour));
}

const meta = {
  component: ApplicationEditor,
  args: { app: lumen, lookBack, usual: NO_HISTORY, process: null },
  decorators: [(Story) => <main>{Story()}</main>],
} satisfies Meta<typeof ApplicationEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("list", { name: "Completed" })).toBeVisible();
    await expect(await canvas.findAllByText(/ · Completed$/)).toHaveLength(2);
    await expect(completedBars(canvas, "bg-fg-success-strong")).toHaveLength(2);
    const segments = within(canvas.getByRole("list", { name: "Interviews by date" })).getAllByRole("link");
    await expect(segments.map((s) => s.textContent?.match(/R\d/)?.[0])).toEqual(["R1", "R2", "R3", "R4"]);
    await expect(segments[3]).toHaveAccessibleName(/^Round 4 · .*Leadership$/);
    await expect(canvas.getByRole("heading", { level: 2, name: "Round 3 · Technical Deep-Dive" })).toBeVisible();
    const next = canvas.getByRole("region", { name: "Round 3 · Technical Deep-Dive" });
    const takeaways = within(within(next).getByRole("list", { name: "Takeaways for this interview" })).getAllByRole("listitem");
    await expect(takeaways).toHaveLength(2);
    await expect(takeaways[0]).toHaveTextContent(/^Takeaway from Hiring Manager · .+Lead with the decision/);
    await expect(takeaways[1]).toHaveTextContent("From your last Project deep-dive · Fernway HealthDraw the system");
    await expect(within(within(next).getByRole("list", { name: "They asked last time" })).getAllByRole("listitem")).toHaveLength(3);
    await expect(within(next).queryByText(/Carried forward/)).not.toBeInTheDocument();
    await expect(canvas.getByText("Interview scheduled")).toBeVisible();
    // A completed interview shows all three interview notes fields inline.
    const completed = canvas.getByRole("list", { name: "Completed" });
    await expect(within(completed).getByRole("list", { name: "They asked" })).toBeVisible();
    await expect(within(completed).getByText(/Lead with the decision, then the trade-off, then what I would measure/)).toBeVisible();
    await expect(canvas.queryByText("$210k–$240k")).not.toBeInTheDocument();
    // Active: no outcome card, and no Ended in the Details card.
    await expect(canvas.queryByRole("heading", { name: "Rejected" })).not.toBeInTheDocument();
    await expect(canvas.queryByText("Ended")).not.toBeInTheDocument();
    const rows = canvas.getAllByRole("link", { name: /^Open interview: / });
    await expect(rows.map((row) => row.textContent)).toEqual([
      "Open interview: Leadership",
      "Open interview: Hiring Manager",
      "Open interview: Recruiter Screen",
    ]);
  },
};

export const WithThisProcess: Story = {
  args: { process: thisProcess([lumen, fernway], lumen) },
  play: async ({ canvas }) => {
    const card = within(canvas.getByRole("region", { name: "This process" }));
    await expect(card.getByRole("link", { name: "Compare in reports" })).toHaveAttribute("href", "/reports?tab=progress");
    await expect(card.queryByText("Chance of an offer")).not.toBeInTheDocument();
  },
};

export const FormattedNotes: Story = {
  args: {
    app: {
      ...lumen,
      interviews: lumen.interviews.map((i) =>
        i.id === "screen" ? { ...i, how_it_went: "# Screen\n\n**Band** lines up.\n\n1. Send a thank-you\n2. Book the next round" } : i,
      ),
    },
  },
  play: async ({ canvas }) => {
    const completed = canvas.getByRole("list", { name: "Completed" });
    // Under the Completed section's h3, a title is an h4.
    await expect(within(completed).getByRole("heading", { level: 4, name: "Screen" })).toBeVisible();
    await expect(within(completed).getByText("Band").tagName).toBe("STRONG");
  },
};

export const NoInterviews: Story = {
  args: { app: quillon },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "No interviews yet" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Add interview" })).toHaveAttribute("href", "/interviews/new?application=quillon");
    await expect(await canvas.findByText(/Applied · 5 days/)).toBeVisible();
  },
};

export const Offer: Story = {
  args: {
    app: {
      ...lumen,
      status: "closed",
      outcome: "offer",
      is_waiting: false,
      interviews: lumen.interviews.map((i) => ({ ...i, at: i.completed ? i.at : daysFromNow(-3), completed: true })),
    },
  },
  play: async ({ canvas }) => {
    await expect(completedBars(canvas, "bg-tone-gray-fg")).toHaveLength(4);
    await expect(completedBars(canvas, "bg-fg-success-strong")).toHaveLength(0);
    await expect(canvas.getByRole("heading", { level: 2, name: "Offer" })).toBeVisible();
    await expect(canvas.getByText("After 4 interviews.")).toBeVisible();
    await expect(canvas.getByText("Ended").nextElementSibling).toHaveTextContent("Add closed date · Offer");
  },
};

export const Closed: Story = {
  args: { app: rejected },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Rejected" })).toBeVisible();
    await expect(canvas.getByText(/^After 2 interviews, 24 days from applying\./)).toBeVisible();
    await expect(canvas.getByText("They went with an internal candidate.")).toBeVisible();
    await expect(canvas.getByText("What you’re taking from it")).toBeVisible();
    await expect(canvas.getByText("From Hiring Manager", { exact: false })).toBeVisible();
    const ended = canvas.getByText("Ended").nextElementSibling;
    await expect(ended).toHaveTextContent(/ · Rejected$/);
    await expect(ended).not.toHaveTextContent("Add closed date");
    // The outcome card comes before the interviews card.
    const outcome = canvas.getByRole("region", { name: "Rejected" });
    const interviews = canvas.getByRole("region", { name: "Interviews" });
    await expect(outcome.compareDocumentPosition(interviews) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  },
};

export const ClosedWithNothingAdded: Story = {
  args: {
    app: {
      ...rejected,
      closed_on: null,
      outcome_note: null,
      interviews: rejected.interviews.map((i) => ({ ...i, takeaway: null })),
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("After 2 interviews.")).toBeVisible();
    await expect(canvas.queryByText("What you’re taking from it")).not.toBeInTheDocument();
    await expect(canvas.getByText("Ended").nextElementSibling).toHaveTextContent("Add closed date · No offer · Rejected");
  },
};

export const EditClosedDetails: Story = {
  args: { app: rejected },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await expect(canvas.getByRole("button", { name: /^Closed date, / })).toBeVisible();
    const note = canvas.getByRole("textbox", { name: /^Outcome note/ });
    await expect(note).toHaveValue("They went with an internal candidate.");
    await userEvent.clear(note);
    await userEvent.type(note, "The role was reshaped.");
    await userEvent.tab();
    await waitFor(() => expect(actions.updateApplicationAction).toHaveBeenCalledWith("lumen", { outcome_note: "The role was reshaped." }));
  },
};

export const ClosedDateBeforeApplied: Story = {
  args: { app: { ...rejected, closed_on: rejected.applied_on } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await userEvent.click(canvas.getByRole("button", { name: /^Closed date, / }));
    // The calendar opens on the picked day: pick the day before it.
    await userEvent.keyboard("{ArrowLeft}{Enter}");
    await expect((await canvas.findAllByText("The closed date can’t be before the applied date."))[0]).toBeVisible();
    await expect(actions.updateApplicationAction).not.toHaveBeenCalled();
  },
};

export const Reopen: Story = {
  args: { app: rejected },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More actions, Lumen Bio" }));
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Reopen" }));
    await waitFor(() => expect(actions.updateApplicationAction).toHaveBeenCalledWith("lumen", { status: "active" }));
  },
};

export const ChangeOutcome: Story = {
  args: { app: rejected },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit outcome…" }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: "Edit outcome" });
    await userEvent.click(within(dialog).getByRole("combobox", { name: "Cause" }));
    await userEvent.click(await within(canvasElement.ownerDocument.body).findByRole("option", { name: "Position filled" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(actions.updateApplicationAction).toHaveBeenCalledWith("lumen", {
        outcome: "no_offer",
        cause: "position_filled",
        outcome_note: rejected.outcome_note,
      }),
    );
  },
};

export const NothingToLookBackAt: Story = {
  args: { lookBack: { takeaways: [], theyAsked: null } },
  play: async ({ canvas }) => {
    const next = canvas.getByRole("region", { name: "Round 3 · Technical Deep-Dive" });
    await expect(within(next).queryByRole("list", { name: "Takeaways for this interview" })).not.toBeInTheDocument();
    await expect(within(next).queryByRole("list", { name: "They asked last time" })).not.toBeInTheDocument();
  },
};

export const NextHasPrepNotes: Story = {
  args: {
    app: {
      ...lumen,
      interviews: lumen.interviews.map((i) =>
        i.id === "deep-dive" ? { ...i, prep_notes: "Bring the feature store migration story. Ask who owns on-call." } : i,
      ),
    },
  },
  play: async ({ canvas }) => {
    const next = canvas.getByRole("region", { name: "Round 3 · Technical Deep-Dive" });
    await expect(within(next).getByText(/Bring the feature store migration story/)).toBeVisible();
    await expect(within(next).queryByRole("link", { name: "Add prep notes" })).not.toBeInTheDocument();
  },
};

export const NextUpOnAPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    const next = canvas.getByRole("region", { name: "Round 3 · Technical Deep-Dive" });
    const add = visibleLink(next, "Add prep notes");
    await expect(add.innerText).toBe("Add prep notes");
    await expectLabelsFit([add]);
    await expectCtaLinkBelowButtons(next, "Open interview");
  },
};

export const NextUpOnA375Phone: Story = {
  ...NextUpOnAPhone,
  globals: { viewport: { value: "phone", isRotated: false } },
};

/** An Unscheduled interview: through to the next round, with no date yet. */
const unscheduledLeadership = interview("leadership", {
  application_id: "lumen",
  category: "people_management",
  title: "Leadership",
  at: null,
  completed: false,
  prep_notes: "Ask who I’d be meeting.\nHave the org-design story ready.",
});

export const NextUpDateTbd: Story = {
  args: { app: { ...lumen, interviews: [...lumen.interviews.filter((i) => i.completed), unscheduledLeadership] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Next round · date TBD")).toBeVisible();
    const next = canvas.getByRole("region", { name: "Round 3 · Leadership" });
    await expect(next).toHaveTextContent(/Next up · date TBD/i);
    await expect(within(next).getByRole("link", { name: "Add the date" })).toHaveAttribute(
      "href",
      "/applications/lumen/interviews/leadership?edit=details",
    );
    await expect(within(next).getByText(/Have the org-design story ready/)).toBeVisible();
    const segments = within(canvas.getByRole("list", { name: "Interviews by date" })).getAllByRole("link");
    await expect(segments[2]).toHaveAccessibleName(/^Round 3 · Date TBD.*Leadership$/);
  },
};

export const NextUpDateTbdOnAPhone: Story = {
  ...NextUpDateTbd,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

export const LaterDateTbd: Story = {
  args: { app: { ...lumen, interviews: [...lumen.interviews.filter((i) => i.id !== "leadership"), unscheduledLeadership] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Interview scheduled")).toBeVisible();
    await expect(canvas.getByRole("heading", { level: 2, name: "Round 3 · Technical Deep-Dive" })).toBeVisible();
    const later = canvas.getByRole("list", { name: "Later" });
    await expect(within(later).getByText("TBD")).toBeVisible();
    await expect(within(later).getByText("Date TBD")).toHaveClass("sr-only");
  },
};

/** Lumen Bio with two interviews today (the next one, then another), one more ahead, and an Unscheduled one. */
const byDay = {
  ...lumen,
  interviews: [
    ...lumen.interviews.filter((i) => i.completed),
    interview("today-early", {
      application_id: "lumen",
      category: "project_deep_dive",
      title: "Technical Deep-Dive",
      at: daysFromNow(0, 11),
      completed: false,
    }),
    interview("today-late", {
      application_id: "lumen",
      category: "people_management",
      title: "Leadership with the Director of Platform and the VP of Engineering",
      at: daysFromNow(0, 16),
      completed: false,
    }),
    interview("panel", { application_id: "lumen", category: "technical", title: "Panel", at: daysFromNow(4, 10), completed: false }),
    unscheduledLeadership,
  ],
};

export const InterviewsByDay: Story = {
  args: { app: byDay },
  play: async ({ canvas }) => {
    const later = canvas.getByRole("list", { name: "Later" });
    await expect(within(later).getByText("Today")).toBeVisible();
    await expect(within(later).getByText("4:00 PM")).toBeVisible();
    await expect(within(later).getByText("TBD")).toBeVisible();
    await expect(later).not.toHaveTextContent(/in \d+ days/);
    const completed = canvas.getByRole("list", { name: "Completed" });
    await expect(within(completed).getByText(/Band lines up with what I asked for/)).toBeVisible();
  },
};

export const InterviewsByDayOnA375Phone: Story = {
  args: { app: byDay },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Interviews" });
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
    const rights = within(card)
      .getAllByRole("link", { name: /^Open interview: / })
      .map((row) => row.getBoundingClientRect().right);
    await expect(Math.max(...rights)).toBeLessThanOrEqual(card.getBoundingClientRect().right);
  },
};

export const InterviewsByDayOnAPhone: Story = {
  ...InterviewsByDayOnA375Phone,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

export const RevealSalary: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Reveal salary" }));
    await expect(canvas.getByText("$210k–$240k")).toBeVisible();
  },
};

export const NothingAdded: Story = {
  args: { app: { ...quillon, salary: null, posting_url: null } },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("button", { name: "Add salary" })).toHaveClass("underline", "text-sm");
    await userEvent.click(canvas.getByRole("button", { name: "Add posting link" }));
    await expect(canvas.getByRole("heading", { name: "Edit details" })).toBeVisible();
    await waitFor(() => expect(canvas.getByRole("textbox", { name: /^Posting link/ })).toHaveFocus());
  },
};

export const EditDetails: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await expect(canvas.getByRole("heading", { name: "Edit details" })).toBeVisible();
    await expect(canvas.getByLabelText(/^Salary/)).toHaveAttribute("type", "password");
    const company = canvas.getByRole("textbox", { name: /^Company/ });
    await userEvent.clear(company);
    await userEvent.type(company, "Lumen Labs");
    await userEvent.tab();
    await waitFor(() => expect(actions.updateApplicationAction).toHaveBeenCalledWith("lumen", { company: "Lumen Labs" }));
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await expect(canvas.getByRole("button", { name: "Edit details" })).toHaveFocus();
  },
};

export const PickHybrid: Story = {
  args: { app: quillon },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await userEvent.click(canvas.getByRole("radio", { name: "Hybrid" }));
    await waitFor(() => expect(actions.updateApplicationAction).toHaveBeenCalledWith("quillon", { location: "hybrid" }));
    await userEvent.click(canvas.getByRole("radio", { name: "2 days a week" }));
    await waitFor(() => expect(actions.updateApplicationAction).toHaveBeenCalledWith("quillon", { location: "hybrid", office_days: 2 }));
  },
};

export const DetailError: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    const posting = canvas.getByRole("textbox", { name: /^Posting link/ });
    await userEvent.clear(posting);
    await userEvent.type(posting, "not a link");
    await userEvent.tab();
    await expect(posting).toHaveAttribute("aria-invalid", "true");
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await expect(posting).toHaveFocus();
    await expect(actions.updateApplicationAction).not.toHaveBeenCalled();
  },
};

export const SaveFails: Story = {
  beforeEach: () => {
    mocked(actions.updateApplicationAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await userEvent.click(canvas.getByRole("radio", { name: "In-office" }));
    await expect(await canvas.findByRole("button", { name: "Retry, Location" })).toBeVisible();
  },
};

export const Close: Story = {
  args: { app: { ...lumen, is_waiting: true, interviews: lumen.interviews.filter((i) => i.completed) } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Close…" }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: "Close application" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Close application" }));
    await waitFor(() =>
      expect(actions.updateApplicationAction).toHaveBeenCalledWith("lumen", {
        status: "closed",
        outcome: "no_offer",
        cause: null,
        outcome_note: null,
        closed_on: todayLocal(),
        interviews: [],
      }),
    );
  },
};

export const CloseAsks: Story = {
  args: { app: { ...lumen, interviews: [...lumen.interviews.filter((i) => i.id !== "leadership"), unscheduledLeadership] } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Close…" }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: "Close application" });
    await expect(within(dialog).getByRole("heading", { name: "What became of these interviews?" })).toBeVisible();
    await expect(actions.updateApplicationAction).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Close application" }));
    await waitFor(() =>
      expect(actions.updateApplicationAction).toHaveBeenCalledWith("lumen", {
        status: "closed",
        outcome: "no_offer",
        cause: null,
        outcome_note: null,
        closed_on: todayLocal(),
        interviews: [
          { id: "deep-dive", cancelled: true },
          { id: "leadership", cancelled: true },
        ],
      }),
    );
  },
};

export const CloseAsksThenEscape: Story = {
  args: CloseAsks.args,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const closeButton = canvas.getByRole("button", { name: "Close…" });
    await userEvent.click(closeButton);
    await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: "Close application" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(closeButton).toHaveFocus());
    await expect(actions.updateApplicationAction).not.toHaveBeenCalled();
  },
};

/** Withdrawn with Leadership booked and Panel still Date TBD: both kept, Cancelled. */
const withdrawn = {
  ...rejected,
  cause: "withdrawn" as const,
  interviews: [
    ...rejected.interviews,
    { ...unscheduledLeadership, at: on(-1, 15), cancelled: true, takeaway: "Ask who decides." },
    { ...unscheduledLeadership, id: "panel", title: "Panel", category: "culture" as const, cancelled: true, prep_notes: null },
  ],
};

export const ClosedWithCancelledInterviews: Story = {
  args: { app: withdrawn },
  play: async ({ canvas }) => {
    const segments = within(canvas.getByRole("list", { name: "Interviews by date" })).getAllByRole("link");
    await expect(segments[2]).toHaveAccessibleName(/^Round 3 · .+ · Cancelled.*Leadership$/);
    await expect(segments[3]).toHaveAccessibleName(/^Round 4 · Cancelled.*Panel$/);
    const list = canvas.getByRole("list", { name: "Cancelled" });
    await expect(list).toHaveTextContent("Leadership");
    await expect(list).toHaveTextContent("Panel");
    await expect(canvas.getByText(/^After 2 interviews, /)).toBeVisible();
    await expect(
      canvas.getByText((_, element) => element?.tagName === "P" && /^From Leadership · .+ · Cancelled$/.test(element.textContent ?? "")),
    ).toBeVisible();
    await expect(canvas.queryByText(/Next up/i)).not.toBeInTheDocument();
  },
};

export const ClosedWithCancelledInterviewsOnAPhone: Story = {
  ...ClosedWithCancelledInterviews,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Interviews" });
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
  },
};

export const DeleteApplication: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More actions, Lumen Bio" }));
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Delete application" }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole("alertdialog", { name: "Delete application?" });
    await expect(dialog).toHaveTextContent("Lumen Bio, Engineering Manager, ML Platform will be deleted.");
  },
};

export const LongText: Story = {
  args: {
    app: {
      ...lumen,
      company: "Northern Lights Software Engineering Co-operative of British Columbia",
      title: "Senior Staff Software Engineer, Developer Experience and Internal Platform Tooling",
      posting_url: "https://careers.northern-lights-software-engineering-cooperative.example/platform/senior-staff",
    },
  },
};

// A posting's page: no applied date, no interviews, Mark applied.
const alder = posting("alder", {
  company: "Alder & Finch",
  title: "Platform Engineer",
  location: "remote",
  posting_url: "https://jobs.example.com/alder-finch/platform-engineer",
  // Noon local time, so it is Nov 17 in every time zone the stories run in.
  created_at: daysFromNow(-1, 12),
});

export const Posting: Story = {
  render: () => <PostingEditor posting={alder} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Alder & Finch" })).toBeVisible();
    await expect(canvas.getByRole("heading", { level: 1 }).closest("main")).toHaveTextContent("Saved Nov 17");
    await expect(canvas.getByRole("button", { name: /^Mark applied/ })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: /^Close…$/ })).not.toBeInTheDocument();
    await expect(canvas.queryByText("Applied")).not.toBeInTheDocument();
    await expect(canvas.queryByRole("heading", { name: "Interviews" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("heading", { name: "Details" })).toBeVisible();
    await expect(canvas.getByText("Posting link")).toBeVisible();
  },
};

export const PostingMarkApplied: Story = {
  render: () => <PostingEditor posting={alder} />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Mark applied/ }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: "When did you apply?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Mark applied" }));
    await waitFor(() => expect(actions.markAppliedAndOpenAction).toHaveBeenCalledWith("alder", todayLocal()));
    await expect(actions.markAppliedAction).not.toHaveBeenCalled();
  },
};

export const PostingEditDetails: Story = {
  render: () => <PostingEditor posting={alder} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await expect(canvas.getByLabelText(/^Company/)).toBeVisible();
    await expect(canvas.queryByText("Applied", { selector: "label" })).not.toBeInTheDocument();
    const title = canvas.getByLabelText(/^Title/);
    await userEvent.clear(title);
    await userEvent.type(title, "Staff Platform Engineer");
    await userEvent.tab();
    await waitFor(() => expect(actions.updatePostingAction).toHaveBeenCalledWith("alder", { title: "Staff Platform Engineer" }));
    await expect(actions.updateApplicationAction).not.toHaveBeenCalled();
  },
};

export const PostingDelete: Story = {
  render: () => <PostingEditor posting={alder} />,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
    await userEvent.click(canvas.getByRole("button", { name: "More actions, Alder & Finch" }));
    const items = await canvas.findAllByRole("menuitem");
    await expect(items.map((item) => item.textContent)).toEqual(["Delete posting"]);
    await userEvent.click(items[0]);
    const dialog = await within(canvasElement.ownerDocument.body).findByRole("alertdialog", { name: "Delete posting?" });
    await expect(dialog).toHaveTextContent("Alder & Finch, Platform Engineer will be deleted.");
  },
};
