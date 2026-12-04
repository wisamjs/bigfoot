import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fireEvent, screen, within } from "storybook/test";
import { isOver, prepLookBack, takeawayShowsOn, type Application } from "@/lib/applications";
import { categoryRecord } from "@/lib/repeated-questions";
import { expectBigfootClear } from "@/test/art";
import {
  applications,
  brightwater,
  cobalt,
  DESKTOP,
  harbour,
  lumen,
  MOBILE,
  NARROW,
  northwind,
  PAGE,
  ratedApplications,
  tilth,
  unscheduledApplications,
  user,
} from "@/test/pages";
import { InterviewNotFoundPage, InterviewPage, InterviewPageSkeleton } from "@/features/applications/interview-page/interview-page";

// Server Actions are mocked (src/app/applications/__mocks__/actions.ts), and today is fixed
// (src/test/pages.ts). The look back, where a takeaway shows, and the category's record are worked
// out from every application, as the route does.

/** The page's props for `app`'s interview `id`, as the route works them out. */
function page(app: Application, id: string, all = applications) {
  const interview = app.interviews.find((i) => i.id === `${app.id}-${id}`)!;
  return {
    app,
    interview,
    lookBack: isOver(interview) ? undefined : prepLookBack(all, app, interview),
    showsOn: takeawayShowsOn(all, app, interview),
    record: categoryRecord(all, app, interview),
  };
}

/** Bigfoot: "question-sign" on interview not found, "notebook" and "writing" in the empty notes cards. */
type Art = "question-sign" | "notebook" | "writing";
const ART: Art[] = ["question-sign", "notebook", "writing"];

/**
 * `story`, also checking that the `shown` art is visible, clear of text and controls, and the rest is
 * absent (listed in ART's order). A phone shows the same art as a laptop, smaller.
 */
const withArt = (story: Story, shown: Art[]): Story => ({
  ...story,
  play: async (context) => {
    await story.play?.(context);
    const visible = (name: Art) =>
      context.canvasElement.querySelector<HTMLImageElement>(`img[src*="bigfoot-${name}"]`)?.checkVisibility() ?? false;
    await expect(ART.filter(visible)).toEqual(shown);
    await Promise.all(shown.map((name) => expectBigfootClear(context.canvasElement, `bigfoot-${name}`)));
  },
});
/** The same story in the light theme. */
const LIGHT = { globals: { ...DESKTOP.globals, theme: "light" } } satisfies Story;

const meta = {
  title: "Pages/Interview",
  component: InterviewPage,
  args: { user, ...page(lumen, "deep-dive") },
  ...PAGE,
} satisfies Meta<typeof InterviewPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Before it's over, interview notes are one muted line with no button, unless some are
 * written already. Checks the line is visible and fits the page.
 */
async function expectNotesFolded(canvas: ReturnType<typeof within>, canvasElement: HTMLElement) {
  const notes = canvas.getByRole("region", { name: "Interview notes" });
  await expect(within(notes).getByText("Interview notes open once it’s over.")).toBeVisible();
  await expect(within(notes).queryByRole("button")).not.toBeInTheDocument();
  await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(
    canvasElement.ownerDocument.documentElement.clientWidth,
  );
}

/** In two days: prep notes, the takeaways that apply, and They asked last time, then interview notes folded. */
const upcoming: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expectNotesFolded(canvas, canvasElement);
    const breadcrumb = canvas.getByRole("navigation", { name: "Breadcrumb" });
    await expect(within(breadcrumb).getByRole("link", { name: "Lumen Bio" })).toBeVisible();
    await expect(within(breadcrumb).getByRole("link", { name: "Applications" })).toHaveAttribute("href", "/applications");
    await expect(canvas.getByText("Draw the system before talking through it.")).toBeVisible();
  },
};
export const UpcomingDesktop: Story = { ...withArt(upcoming, []), ...DESKTOP };
export const UpcomingMobile: Story = { ...withArt(upcoming, []), ...MOBILE };
export const UpcomingNarrow: Story = { ...withArt(upcoming, []), ...NARROW };

/**
 * Upcoming, with nothing written yet and nothing to look back on: Bigfoot in the prep notes card,
 * smaller on a phone, and interview notes folded to one line.
 */
const upcomingEmpty: Story = {
  args: page(northwind, "onsite"),
  play: async ({ canvas, canvasElement }) => expectNotesFolded(canvas, canvasElement),
};
export const UpcomingEmptyDesktop: Story = { ...withArt(upcomingEmpty, ["notebook"]), ...DESKTOP };
export const UpcomingEmptyLight: Story = { ...withArt(upcomingEmpty, ["notebook"]), ...LIGHT };
export const UpcomingEmptyMobile: Story = { ...withArt(upcomingEmpty, ["notebook"]), ...MOBILE };
export const UpcomingEmptyNarrow: Story = { ...withArt(upcomingEmpty, ["notebook"]), ...NARROW };

/** Completed, with interview notes and a takeaway for next time, and where that takeaway shows. */
const completed: Story = {
  args: page(lumen, "manager"),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText(/Lead with the decision, then the trade-off/).length).toBeGreaterThan(0);
  },
};
export const CompletedDesktop: Story = { ...withArt(completed, []), ...DESKTOP };
export const CompletedMobile: Story = { ...withArt(completed, []), ...MOBILE };

/** Completed with no notes: the three fields open. */
const noNotes: Story = {
  args: page(northwind, "screen"),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "How did it go?" })).toBeVisible();
  },
};
export const NoNotesDesktop: Story = { ...withArt(noNotes, []), ...DESKTOP };
export const NoNotesMobile: Story = { ...withArt(noNotes, []), ...MOBILE };
export const NoNotesNarrow: Story = { ...withArt(noNotes, []), ...NARROW };

/** An interview of a Closed (Rejected) Application. */
const ofClosed: Story = { args: page(brightwater, "deep-dive") };
export const OfClosedApplicationDesktop: Story = { ...ofClosed, ...DESKTOP };
export const OfClosedApplicationMobile: Story = { ...ofClosed, ...MOBILE };

/** A deleted interview, a malformed id or another job seeker's: Bigfoot right of the title, smaller on a phone. */
const notFound: Story = {
  render: () => <InterviewNotFoundPage user={user} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Interview not found" })).toBeVisible();
  },
};
export const NotFoundDesktop: Story = { ...withArt(notFound, ["question-sign"]), ...DESKTOP };
export const NotFoundLight: Story = { ...withArt(notFound, ["question-sign"]), ...LIGHT };
export const NotFoundMobile: Story = { ...withArt(notFound, ["question-sign"]), ...MOBILE };
export const NotFoundNarrow: Story = { ...withArt(notFound, ["question-sign"]), ...NARROW };

/** While the interview loads. */
const loading: Story = { render: () => <InterviewPageSkeleton /> };
export const LoadingDesktop: Story = { ...loading, ...DESKTOP };
export const LoadingMobile: Story = { ...loading, ...MOBILE };

/** Tilth's round, as a System design one, in the search with three earlier System design rounds. */
const tilthDesign: Application = {
  ...tilth,
  interviews: tilth.interviews.map((i) => ({ ...i, category: "system_design" as const, title: "System Design" })),
};
const recordRegion = (canvas: ReturnType<typeof within>) => canvas.queryByRole("region", { name: /^Your .+ rounds/ });

/**
 * Upcoming, with the category's record beside the prep notes: passed 1 of 4 System design rounds,
 * and the two questions they asked more than once. Under 1100 px it goes under the prep notes.
 */
const withRecord: Story = {
  args: page(tilthDesign, "manager", [...ratedApplications.filter((app) => app.id !== "tilth"), tilthDesign]),
  play: async ({ canvas, canvasElement }) => {
    const record = within(recordRegion(canvas)!);
    await expect(record.getByRole("heading", { name: "Passed 1 of 4" })).toBeVisible();
    const rows = within(record.getByRole("list", { name: "What System design interviews asked most" })).getAllByRole("listitem");
    await expect(rows.map((row) => row.textContent)).toEqual(["Design a rate limiter3 times", "How would you shard this table?2 times"]);
    await expect(record.getByRole("link", { name: "All System design questions" })).toHaveAttribute(
      "href",
      "/reports?tab=improve&category=system_design",
    );
    const prep = canvas.getByRole("region", { name: "Prep notes" }).getBoundingClientRect();
    const box = recordRegion(canvas)!.getBoundingClientRect();
    const wide = canvasElement.ownerDocument.documentElement.clientWidth >= 1100;
    await expect(wide ? box.left >= prep.right : box.top >= prep.bottom).toBe(true);
    await expectNotesFolded(canvas, canvasElement);
  },
};
export const WithRecordDesktop: Story = { ...withArt(withRecord, ["notebook"]), ...DESKTOP };
export const WithRecordLight: Story = { ...withArt(withRecord, ["notebook"]), ...LIGHT };
export const WithRecordMobile: Story = { ...withArt(withRecord, ["notebook"]), ...MOBILE };
export const WithRecordNarrow: Story = { ...withArt(withRecord, ["notebook"]), ...NARROW };

export const RecordTooFew: Story = {
  args: page(tilth, "manager"),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "Prep notes" })).toBeVisible();
    await expect(recordRegion(canvas)).not.toBeInTheDocument();
  },
  ...DESKTOP,
};

export const RecordCompleted: Story = {
  args: page(cobalt, "design", ratedApplications),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("navigation", { name: "Other rounds" })).toBeVisible();
    await expect(recordRegion(canvas)).not.toBeInTheDocument();
  },
  ...DESKTOP,
};

/** Unscheduled: interview notes folded, as it hasn't happened yet. */
const dateTbd: Story = {
  args: page(harbour, "leadership", unscheduledApplications),
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("Upcoming · date TBD")).toBeVisible();
    await expect(canvas.getByText("Get ready")).toBeVisible();
    await expectNotesFolded(canvas, canvasElement);
  },
};
export const DateTbdDesktop: Story = { ...withArt(dateTbd, []), ...DESKTOP };
export const DateTbdMobile: Story = { ...withArt(dateTbd, []), ...MOBILE };
export const DateTbdNarrow: Story = { ...withArt(dateTbd, []), ...NARROW };

/**
 * Opened from Add the date: Edit details is open with Date TBD off, ready for the date.
 * Tapping the date opens its calendar, and picking a day keeps Edit details open. So
 * does scrolling the page with a finger that starts outside it, on the notes.
 */
const addTheDate: Story = {
  args: { ...page(harbour, "leadership", unscheduledApplications), editDetails: true },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("switch", { name: "Date TBD" })).not.toBeChecked();
    await userEvent.click(canvas.getByRole("button", { name: "Date, Pick a date" }));
    await userEvent.click(within(await screen.findByRole("grid")).getByText("15"));
    await expect(canvas.getByRole("form", { name: "Edit details" })).toBeVisible();
    await expect(canvas.getByLabelText("Time")).toBeEnabled();
    // A touch scroll: the browser cancels the press once the finger moves, and no click follows.
    const outside = canvas.getAllByRole("heading", { level: 2 })[0];
    fireEvent.pointerDown(outside, { pointerType: "touch" });
    window.scrollBy(0, 200);
    fireEvent.pointerCancel(outside, { pointerType: "touch" });
    window.scrollTo(0, 0);
    await expect(canvas.getByRole("form", { name: "Edit details" })).toBeVisible();
    // Nothing was saved, so nothing was checked: no problem shows.
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
  },
};
export const AddTheDateDesktop: Story = { ...addTheDate, ...DESKTOP };
export const AddTheDateMobile: Story = { ...addTheDate, ...MOBILE };
export const AddTheDateNarrow: Story = { ...addTheDate, ...NARROW };

/** Harbour, Withdrawn before its Leadership interview was booked: that interview is Cancelled, with no date. */
const harbourWithdrawn: Application = {
  ...harbour,
  status: "closed",
  outcome: "no_offer",
  cause: "withdrawn",
  closed_on: harbour.applied_on,
  is_waiting: false,
  interviews: harbour.interviews.map((i) => (i.id === "harbour-leadership" ? { ...i, cancelled: true } : i)),
};

/** Cancelled: prep notes first, and interview notes that can still be added. */
const cancelled: Story = {
  args: page(
    harbourWithdrawn,
    "leadership",
    unscheduledApplications.map((a) => (a.id === "harbour" ? harbourWithdrawn : a)),
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Cancelled")[0]).toBeVisible();
    await expect(canvas.getAllByText("Date TBD")[0]).toBeVisible();
    await expect(canvas.queryByText("Get ready")).not.toBeInTheDocument();
    await expect(canvas.queryByText("How did it go?")).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Add interview notes" })).toBeVisible();
  },
};
export const CancelledDesktop: Story = { ...cancelled, ...DESKTOP };
export const CancelledMobile: Story = { ...cancelled, ...MOBILE };
export const CancelledNarrow: Story = { ...cancelled, ...NARROW };

/** Edit details on a Cancelled interview: Cancelled and Date TBD are on; turning Cancelled off asks for a past date. */
const cancelledEditing: Story = {
  args: { ...cancelled.args, editDetails: true },
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole("switch", { name: "Cancelled" });
    await expect(toggle).toBeChecked();
    await expect(canvas.getByRole("switch", { name: "Date TBD" })).toBeChecked();
    await userEvent.click(toggle);
    await expect(canvas.queryByRole("switch", { name: "Date TBD" })).not.toBeInTheDocument();
  },
};
export const CancelledEditingDesktop: Story = { ...cancelledEditing, ...DESKTOP };
export const CancelledEditingMobile: Story = { ...cancelledEditing, ...MOBILE };
export const CancelledEditingNarrow: Story = { ...cancelledEditing, ...NARROW };
