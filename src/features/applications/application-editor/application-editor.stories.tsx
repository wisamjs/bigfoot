import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, waitFor, within } from "storybook/test";
import * as actions from "@/app/applications/actions";
import { prepLookBack } from "@/lib/applications";
import { application, interview, posting } from "@/test/applications";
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
  status: "done" as const,
  outcome: "rejected" as const,
  done_on: appliedDaysAgo(2),
  outcome_note: "They went with an internal candidate.",
  interviews: lumen.interviews
    .filter((i) => i.completed)
    .map((i) => (i.id === "screen" ? { ...i, takeaway: "Ask the recruiter about internal candidates early." } : i)),
};

/** Today in the viewer's time zone, as the done date a pick of Mark <Outcome> sends. */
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
  status: "done",
  outcome: "rejected",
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

/** The strip's segments drawn in a colour: a completed interview's is green, or grey once Done. */
function completedBars(canvas: ReturnType<typeof within>, colour: string) {
  return within(canvas.getByRole("list", { name: "Interviews by date" }))
    .getAllByRole("listitem")
    .filter((segment) => segment.firstElementChild?.firstElementChild?.firstElementChild?.classList.contains(colour));
}

const meta = {
  component: ApplicationEditor,
  args: { app: lumen, lookBack },
  decorators: [(Story) => <main>{Story()}</main>],
} satisfies Meta<typeof ApplicationEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * An interview scheduled: the strip (completed interviews green, each segment "R1 · <title>" with
 * its round number), the next interview, "Round 3 · Technical Deep-Dive", with the
 * takeaways that apply (this application's Hiring Manager, and the last Technical Deep-Dive at
 * Fernway Health) and They asked last time, Later and Completed (each with its interview notes inline), and the Details card with the salary hidden.
 */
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
    // In progress: no outcome card, and no Ended in the Details card.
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

/** A completed interview's formatted how it went, inline in Completed: a title, bold and a numbered list. */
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
    // Under the card's "Completed" h3, a title is an h4.
    await expect(within(completed).getByRole("heading", { level: 4, name: "Screen" })).toBeVisible();
    await expect(within(completed).getByText("Band").tagName).toBe("STRONG");
  },
};

/** Waiting, with no interviews yet: Bigfoot and a first Add interview. */
export const NoInterviews: Story = {
  args: { app: quillon },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "No interviews yet" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Add interview" })).toHaveAttribute("href", "/interviews/new?application=quillon");
    await expect(await canvas.findByText(/Waiting · 5 days/)).toBeVisible();
  },
};

/**
 * Done with an Offer, marked before Bigfoot recorded when: its interviews all completed and grey on
 * the strip (the hiring process is over), and the outcome card and Ended with no done date.
 */
export const Offer: Story = {
  args: {
    app: {
      ...lumen,
      status: "done",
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
    await expect(canvas.getByText("Ended").nextElementSibling).toHaveTextContent("Add done date · Offer");
  },
};

/**
 * Rejected, with a done date and an outcome note: the outcome card above the interviews card, with
 * the takeaways of both interviews, newest first, and Ended (the done date and outcome) in Details.
 */
export const Done: Story = {
  args: { app: rejected },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Rejected" })).toBeVisible();
    await expect(canvas.getByText(/^After 2 interviews, 24 days from applying\./)).toBeVisible();
    await expect(canvas.getByText("They went with an internal candidate.")).toBeVisible();
    await expect(canvas.getByText("What you’re taking from it")).toBeVisible();
    await expect(canvas.getByText("From Hiring Manager", { exact: false })).toBeVisible();
    const ended = canvas.getByText("Ended").nextElementSibling;
    await expect(ended).toHaveTextContent(/ · Rejected$/);
    await expect(ended).not.toHaveTextContent("Add done date");
    // The outcome card comes before the interviews card.
    const outcome = canvas.getByRole("region", { name: "Rejected" });
    const interviews = canvas.getByRole("region", { name: "Interviews" });
    await expect(outcome.compareDocumentPosition(interviews) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  },
};

/** Done without a done date, outcome note or takeaways: the card has only the outcome and the interviews counted. */
export const DoneWithNothingAdded: Story = {
  args: {
    app: {
      ...rejected,
      done_on: null,
      outcome_note: null,
      interviews: rejected.interviews.map((i) => ({ ...i, takeaway: null })),
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("After 2 interviews.")).toBeVisible();
    await expect(canvas.queryByText("What you’re taking from it")).not.toBeInTheDocument();
    await expect(canvas.getByText("Ended").nextElementSibling).toHaveTextContent("Add done date · Rejected");
  },
};

/** A Done application's details add its done date and outcome note as fields; the note saves when it's left. */
export const EditDoneDetails: Story = {
  args: { app: rejected },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await expect(canvas.getByRole("button", { name: /^Done date, / })).toBeVisible();
    const note = canvas.getByRole("textbox", { name: /^Outcome note/ });
    await expect(note).toHaveValue("They went with an internal candidate.");
    await userEvent.clear(note);
    await userEvent.type(note, "The role was reshaped.");
    await userEvent.tab();
    await waitFor(() => expect(actions.updateApplicationAction).toHaveBeenCalledWith("lumen", { outcome_note: "The role was reshaped." }));
  },
};

/** A done date before the applied date is refused beside the field and never sent. */
export const DoneDateBeforeApplied: Story = {
  args: { app: { ...rejected, done_on: rejected.applied_on } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await userEvent.click(canvas.getByRole("button", { name: /^Done date, / }));
    // The calendar opens on the picked day: pick the day before it.
    await userEvent.keyboard("{ArrowLeft}{Enter}");
    await expect((await canvas.findAllByText("The done date can’t be before the applied date."))[0]).toBeVisible();
    await expect(actions.updateApplicationAction).not.toHaveBeenCalled();
  },
};

/** Change status… once Done holds Reopen, which clears the outcome, done date and outcome note. */
export const Reopen: Story = {
  args: { app: rejected },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Change status…" }));
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Reopen" }));
    await waitFor(() =>
      expect(actions.updateApplicationAction).toHaveBeenCalledWith("lumen", {
        status: "in_progress",
        outcome: null,
        done_on: null,
        outcome_note: null,
      }),
    );
  },
};

/** Picking another outcome once Done keeps the done date: only the outcome is sent. */
export const ChangeOutcome: Story = {
  args: { app: rejected },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Change status…" }));
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Mark Position filled" }));
    await waitFor(() =>
      expect(actions.updateApplicationAction).toHaveBeenCalledWith("lumen", { status: "done", outcome: "position_filled" }),
    );
  },
};

/** Nothing to look back at: no completed interview has a takeaway or questions, so the next up card shows neither. */
export const NothingToLookBackAt: Story = {
  args: { lookBack: { takeaways: [], theyAsked: null } },
  play: async ({ canvas }) => {
    const next = canvas.getByRole("region", { name: "Round 3 · Technical Deep-Dive" });
    await expect(within(next).queryByRole("list", { name: "Takeaways for this interview" })).not.toBeInTheDocument();
    await expect(within(next).queryByRole("list", { name: "They asked last time" })).not.toBeInTheDocument();
  },
};

/** The next interview already has prep notes: they show instead of Add prep notes. */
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

/**
 * A 320 px phone: Add prep notes is the lone button, in full, and Open interview is a CTA
 * link under it.
 */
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

/** The same on a 375 px phone. */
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

/**
 * Only an Unscheduled interview ahead: "Next round · date TBD" in a neutral pill, the
 * strip ending in a dashed "R3 · Date TBD" segment, and Next up with a "TBD" tile, "Next up · date
 * TBD" and Add the date, which opens its interview page with Edit details open.
 */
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

/** The same on a phone: the strip's line, Add the date in full, and Open interview a CTA link under it. */
export const NextUpDateTbdOnAPhone: Story = {
  ...NextUpDateTbd,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

/**
 * A Scheduled interview ahead and an Unscheduled one after it: still "Interview
 * scheduled", Next up is the Scheduled one, and Later lists the Unscheduled one last, under a
 * dashed "TBD" tile and with no time.
 */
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

/**
 * Later and Completed by day, as Home lists interviews: one tile per day, today's blue with "Today"
 * under it and a rail, each interview its time over its title and category, a completed one's notes
 * under it, and the Unscheduled one under a dashed TBD tile. No day is written out beside a tile.
 */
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

/** The same on a 375 px phone: the long title and its tag wrap under the time, inside the card. */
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

/** The same on a 320 px phone. */
export const InterviewsByDayOnAPhone: Story = {
  ...InterviewsByDayOnA375Phone,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

/** Reveal shows the salary; it starts hidden each time. */
export const RevealSalary: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Reveal salary" }));
    await expect(canvas.getByText("$210k–$240k")).toBeVisible();
  },
};

/**
 * No salary or posting link: each is an add link, lighter than a value, underlined at rest. Add
 * posting link opens Edit details at the posting link field.
 */
export const NothingAdded: Story = {
  args: { app: { ...quillon, salary: null, posting_url: null } },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("button", { name: "Add salary" })).toHaveClass("underline", "text-sm");
    await userEvent.click(canvas.getByRole("button", { name: "Add posting link" }));
    await expect(canvas.getByRole("heading", { name: "Edit details" })).toBeVisible();
    await waitFor(() => expect(canvas.getByRole("textbox", { name: /^Posting link/ })).toHaveFocus());
  },
};

/** Edit details: every detail is a field, the salary masked until Show; a typed one saves when it's left. */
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

/** Picking Hybrid saves it at once and asks for days in office; picking a day saves it too. */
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

/** A detail that isn't valid shows its error, isn't sent, and keeps the fields open on Done. */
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

/** The server refuses a save: the error and a Retry show beside the field. */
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

/**
 * Mark done… holds the Change status choices; with no interview Unscheduled or still ahead, picking
 * one saves at once, with today as the done date, and asks nothing.
 */
export const MarkDone: Story = {
  args: { app: { ...lumen, is_waiting: true, interviews: lumen.interviews.filter((i) => i.completed) } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Mark done…" }));
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Mark Rejected" }));
    await waitFor(() =>
      expect(actions.updateApplicationAction).toHaveBeenCalledWith("lumen", {
        status: "done",
        outcome: "rejected",
        done_on: todayLocal(),
      }),
    );
  },
};

/**
 * With an interview still ahead and an Unscheduled one, Mark Rejected first asks "Did these
 * interviews happen?"; confirming sends the status, the outcome and each answer in one change.
 */
export const MarkDoneAsks: Story = {
  args: { app: { ...lumen, interviews: [...lumen.interviews.filter((i) => i.id !== "leadership"), unscheduledLeadership] } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Mark done…" }));
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Mark Rejected" }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: "Did these interviews happen?" });
    await expect(actions.updateApplicationAction).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Mark Rejected" }));
    await waitFor(() =>
      expect(actions.updateApplicationAction).toHaveBeenCalledWith("lumen", {
        status: "done",
        outcome: "rejected",
        done_on: todayLocal(),
        interviews: [
          { id: "deep-dive", at: null },
          { id: "leadership", at: null },
        ],
      }),
    );
  },
};

/** Escape closes the Mark done dialog, saving nothing, and focus returns to Mark done…. */
export const MarkDoneAsksThenEscape: Story = {
  args: MarkDoneAsks.args,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const markDone = canvas.getByRole("button", { name: "Mark done…" });
    await userEvent.click(markDone);
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Mark Rejected" }));
    await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: "Did these interviews happen?" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(markDone).toHaveFocus());
    await expect(actions.updateApplicationAction).not.toHaveBeenCalled();
  },
};

/**
 * Rejected with an interview that never took place (Abandoned): its strip segment a dashed
 * grey outline reading "R3 · Didn't happen", its own Didn't happen group in the interviews card, left
 * out of the outcome card's count, and no next up card.
 */
export const DoneWithAnAbandonedInterview: Story = {
  args: { app: { ...rejected, interviews: [...rejected.interviews, { ...unscheduledLeadership, takeaway: "Ask who decides." }] } },
  play: async ({ canvas }) => {
    const segments = within(canvas.getByRole("list", { name: "Interviews by date" })).getAllByRole("link");
    await expect(segments[2]).toHaveAccessibleName(/^Round 3 · Didn’t happen.*Leadership$/);
    await expect(canvas.getByRole("list", { name: "Didn’t happen" })).toHaveTextContent("Leadership");
    await expect(canvas.getByText(/^After 2 interviews, /)).toBeVisible();
    await expect(canvas.getByText("From Leadership · Didn’t happen")).toBeVisible();
    await expect(canvas.queryByText(/Next up/i)).not.toBeInTheDocument();
  },
};

/** The same on a phone. */
export const DoneWithAnAbandonedInterviewOnAPhone: Story = {
  ...DoneWithAnAbandonedInterview,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

/** ⋯ holds Delete application, which asks first. */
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

/**
 * "Saved Nov 17" where progress would be, Mark applied where Mark done… is, and the Details card
 * without an applied date; no strip, next up card, or interviews card.
 */
export const Posting: Story = {
  render: () => <PostingEditor posting={alder} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Alder & Finch" })).toBeVisible();
    await expect(canvas.getByRole("heading", { level: 1 }).closest("main")).toHaveTextContent("Saved Nov 17");
    await expect(canvas.getByRole("button", { name: /^Mark applied/ })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: /Mark done/ })).not.toBeInTheDocument();
    await expect(canvas.queryByText("Applied")).not.toBeInTheDocument();
    await expect(canvas.queryByRole("heading", { name: "Interviews" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("heading", { name: "Details" })).toBeVisible();
    await expect(canvas.getByText("Posting link")).toBeVisible();
  },
};

/**
 * Mark applied from the page asks when, today unless changed, then goes on to the new application's
 * page: the action redirects there, so it never hears back.
 */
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

/** Editing a posting's details offers no applied date, and saves to the posting. */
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

/** ⋯ holds only Delete posting, at every width, which asks first. */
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
