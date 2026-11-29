import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { prepTakeaways } from "@/lib/applications";
import { application, interview } from "@/test/applications";
import { expectButtonsShareARow, expectCtaLinkBelowButtons, expectLabelsFit, visibleLink } from "@/test/phone-buttons";
import { on } from "@/test/pages";
import { NextInterviewCard } from "@/features/applications/next-interview-card/next-interview-card";

// The next up card. On the application page it is shown through application-editor.stories.tsx;
// these stories are Home's (BIG-183): the job seeker's soonest upcoming interview, with
// the takeaways that apply (prepTakeaways) and its prep notes. Dates are counted from today.
/** `days` from the stories' fixed today (NOW) at `hour`:00 local time; negative is past. */
const daysFromNow = (days: number, hour = 15) => on(days, hour);

const deepDive = interview("deep-dive", {
  application_id: "lumen",
  category: "project_deep_dive",
  title: "Technical Deep-Dive",
  at: daysFromNow(1, 11),
  completed: false,
});

const lumen = application("lumen", {
  company: "Lumen Bio",
  title: "Engineering Manager, ML Platform",
  is_waiting: false,
  interviews: [
    interview("manager", {
      application_id: "lumen",
      category: "hiring_manager",
      title: "Hiring Manager",
      at: daysFromNow(-10, 11),
      takeaway: "Lead with the decision, then the trade-off, then what I would measure.",
    }),
    deepDive,
  ],
});

// Another application with a Technical Deep-Dive behind it, for the second takeaway.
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

const prepNotes = "Review the feature store migration.\nAsk who owns on-call for the training cluster.";

const meta = {
  component: NextInterviewCard,
  args: {
    on: "home",
    app: { ...lumen, interviews: [lumen.interviews[0], { ...deepDive, prep_notes: prepNotes }] },
    interview: { ...deepDive, prep_notes: prepNotes },
    lookBack: { takeaways: prepTakeaways([lumen, fernway], lumen, deepDive), theyAsked: null },
  },
  parameters: { nextjs: { navigation: { pathname: "/home" } } },
} satisfies Meta<typeof NextInterviewCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Tomorrow's interview with two takeaways and its prep notes; Open interview opens its interview page. */
export const WithTakeawaysAndPrepNotes: Story = {
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Round 2 · Technical Deep-Dive" });
    await expect(within(card).getByText(/^Next up · tomorrow$/i)).toBeVisible();
    await expect(within(card).getByText(/^Lumen Bio · Engineering Manager, ML Platform$/)).toBeVisible();
    await expect(within(card).getByText(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), /)).toBeVisible();
    await expect(within(card).getAllByRole("listitem")).toHaveLength(2);
    await expect(within(card).getByRole("heading", { name: "Prep notes" })).toBeVisible();
    await expect(within(card).getByText(/Review the feature store migration/)).toBeVisible();
    await expect(within(card).getByRole("link", { name: "Open interview" })).toHaveAttribute(
      "href",
      "/applications/lumen/interviews/deep-dive",
    );
  },
};

/**
 * No takeaways apply and no prep notes yet: Add prep notes opens its interview page. It is
 * secondary, as Add application is Home's one brand button (BIG-240).
 */
export const WithoutTakeawaysOrPrepNotes: Story = {
  args: {
    app: lumen,
    interview: deepDive,
    lookBack: { takeaways: [], theyAsked: null },
  },
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Round 2 · Technical Deep-Dive" });
    await expect(within(card).queryByRole("list", { name: "Takeaways for this interview" })).not.toBeInTheDocument();
    await expect(within(card).getByRole("link", { name: "Add prep notes" })).toHaveAttribute(
      "href",
      "/applications/lumen/interviews/deep-dive",
    );
    await expect(within(card).getByText("No prep notes yet.")).toBeVisible();
    await expect(within(card).getByRole("link", { name: "Add prep notes" })).toHaveClass("btn-secondary");
  },
};

/** Takeaways, but no prep notes yet. */
export const TakeawaysWithoutPrepNotes: Story = {
  args: { app: lumen, interview: deepDive },
};

/** Formatted prep notes (BIG-214): a title sits one level under the card's "Prep notes" heading, then bold and a list. */
export const FormattedPrepNotes: Story = {
  args: {
    interview: { ...deepDive, prep_notes: "# Review\n\nThe **feature store** migration:\n\n1. Why we moved\n2. What broke" },
    lookBack: { takeaways: [], theyAsked: null },
  },
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Round 2 · Technical Deep-Dive" });
    await expect(within(card).getByRole("heading", { level: 4, name: "Review" })).toBeVisible();
    await expect(within(card).getByText("feature store").tagName).toBe("STRONG");
    await expect(within(card).getAllByRole("listitem")).toHaveLength(2);
  },
};

/** Prep notes, but no takeaways apply. */
export const PrepNotesWithoutTakeaways: Story = {
  args: { lookBack: { takeaways: [], theyAsked: null } },
};

/**
 * An Unscheduled interview as the application page's Next up (BIG-221), when nothing ahead is
 * Scheduled: a "TBD" tile, "Next up · date TBD" and Add the date, which opens Edit details. The
 * Home's Next up is only ever a Scheduled one.
 */
export const DateTbd: Story = {
  args: {
    on: "application",
    interview: { ...deepDive, at: null, prep_notes: prepNotes },
    app: { ...lumen, interviews: [lumen.interviews[0], { ...deepDive, at: null, prep_notes: prepNotes }] },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/Next up · date TBD/i)).toBeVisible();
    await expect(canvas.getByText("TBD")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Add the date" })).toHaveAttribute(
      "href",
      "/applications/lumen/interviews/deep-dive?edit=details",
    );
  },
};

/** Date TBD with no prep notes yet: Add the date leads, and Add prep notes follows as a secondary button. */
export const DateTbdWithoutPrepNotes: Story = {
  args: {
    on: "application",
    interview: { ...deepDive, at: null },
    app: { ...lumen, interviews: [lumen.interviews[0], { ...deepDive, at: null }] },
    lookBack: { takeaways: [], theyAsked: null },
  },
  play: async ({ canvas }) => {
    const date = canvas.getByRole("link", { name: "Add the date" });
    await expect(date.compareDocumentPosition(canvas.getByRole("link", { name: "Add prep notes" }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    // The application page's one brand button (BIG-240).
    await expect(canvas.getByRole("link", { name: "Add the date" })).toHaveClass("btn-brand");
  },
};

// On a phone, inside the page's 24 px gutter, as Home shows the card.
const onAPhone = (value: "mobile1" | "phone") => ({
  globals: { viewport: { value, isRotated: false } },
  decorators: [
    (Story: () => React.JSX.Element) => (
      <div className="px-6">
        <Story />
      </div>
    ),
  ],
});

/**
 * A 375 px phone (BIG-258): Add prep notes is the lone button, keeping its own width and its full
 * label, and Open interview is a CTA link under it.
 */
export const ButtonsOnAPhone: Story = {
  ...onAPhone("phone"),
  args: WithoutTakeawaysOrPrepNotes.args,
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Round 2 · Technical Deep-Dive" });
    const add = visibleLink(card, "Add prep notes");
    await expect(add.innerText).toBe("Add prep notes");
    await expect(add.getBoundingClientRect().width).toBeLessThan(add.parentElement!.parentElement!.getBoundingClientRect().width - 1);
    await expectLabelsFit([add]);
    await expectCtaLinkBelowButtons(card, "Open interview");
    await expect(visibleLink(card, "Open interview").innerText).toBe("Open interview");
  },
};

/**
 * When, on a 375 px phone: the date tile with the time under it, and the day and time beside the
 * category left to screen readers, as the tile already says it.
 */
export const WhenOnAPhone: Story = {
  ...onAPhone("phone"),
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Round 2 · Technical Deep-Dive" });
    const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(deepDive.at!));
    const tileTime = within(card)
      .getAllByText(time)
      .find((t) => t.closest("[aria-hidden]"))!;
    await expect(tileTime).toBeVisible();
    // Read out but not shown: sr-only clips it to a 1 px box.
    const dayAndTime = within(card)
      .getByText(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), /)
      .closest("time")!.parentElement!;
    await expect(dayAndTime.getBoundingClientRect().width).toBeLessThanOrEqual(1);
  },
};

/** The same on a 320 px phone. */
export const ButtonsOnANarrowPhone: Story = {
  ...ButtonsOnAPhone,
  ...onAPhone("mobile1"),
};

/**
 * Two buttons on a 320 px phone, for an Unscheduled interview with no prep notes (BIG-254): Add the
 * date and Add prep notes share a row, shortened to fit their halves, and Open interview is a CTA
 * link under them.
 */
export const TwoButtonsOnAPhone: Story = {
  ...onAPhone("mobile1"),
  args: DateTbdWithoutPrepNotes.args,
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Round 2 · Technical Deep-Dive" });
    await expectButtonsShareARow(card, ["Add the date", "Add prep notes"]);
    await expectCtaLinkBelowButtons(card, "Open interview");
  },
};

/** With prep notes, there's no button: only the Open interview link. */
export const OnlyTheLinkOnAPhone: Story = {
  ...onAPhone("mobile1"),
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Round 2 · Technical Deep-Dive" });
    await expect(
      within(card)
        .queryAllByRole("link")
        .filter((l) => l.classList.contains("btn")),
    ).toEqual([]);
    await expectCtaLinkBelowButtons(card, "Open interview");
  },
};
