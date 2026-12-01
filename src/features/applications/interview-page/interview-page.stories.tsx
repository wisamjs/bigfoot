import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, within } from "storybook/test";
import { isAbandoned, prepLookBack, takeawayShowsOn, type Application } from "@/lib/applications";
import { expectBigfootClear } from "@/test/art";
import {
  applications,
  brightwater,
  DESKTOP,
  harbour,
  lumen,
  MOBILE,
  NARROW,
  northwind,
  PAGE,
  unscheduledApplications,
  user,
} from "@/test/pages";
import { InterviewNotFoundPage, InterviewPage, InterviewPageSkeleton } from "@/features/applications/interview-page/interview-page";

// An interview's page, whole, as /applications/[id]/interviews/[interviewId] renders it (BIG-203),
// at a laptop's width and a phone's. Server Actions are mocked
// (src/app/applications/__mocks__/actions.ts); "today" is fixed (src/test/pages.ts). The look back
// and where a takeaway shows are worked out from every application, as the route does.

/** The page's props for `app`'s interview `id`, as the route works them out. */
function page(app: Application, id: string, all = applications) {
  const interview = app.interviews.find((i) => i.id === `${app.id}-${id}`)!;
  return {
    app,
    interview,
    lookBack: interview.completed || isAbandoned(app, interview) ? undefined : prepLookBack(all, app, interview),
    showsOn: takeawayShowsOn(all, app, interview),
  };
}

/** Bigfoot (BIG-228): "question-sign" on interview not found, "notebook" and "writing" in the empty notes cards. */
type Art = "question-sign" | "notebook" | "writing";
const ART: Art[] = ["question-sign", "notebook", "writing"];

/**
 * `story`, also checking that the `shown` art is visible, clear of text and controls, and the rest is
 * absent (listed in ART's order). A phone shows the same art as a laptop, smaller (BIG-232).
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
/** On phones, 375px and 320px, in the light theme. */
const MOBILE_LIGHT = { globals: { ...MOBILE.globals, theme: "light" } } satisfies Story;
const NARROW_LIGHT = { globals: { ...NARROW.globals, theme: "light" } } satisfies Story;

const meta = {
  title: "Pages/Interview",
  component: InterviewPage,
  args: { user, ...page(lumen, "deep-dive") },
  ...PAGE,
} satisfies Meta<typeof InterviewPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Before it's over, interview notes are one muted line with no button (BIG-260), unless some are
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
    // "Applications / Lumen Bio" (BIG-252).
    const breadcrumb = canvas.getByRole("navigation", { name: "Breadcrumb" });
    await expect(within(breadcrumb).getByRole("link", { name: "Lumen Bio" })).toBeVisible();
    await expect(within(breadcrumb).getByRole("link", { name: "Applications" })).toHaveAttribute("href", "/applications");
    await expect(canvas.getByText("Draw the system before talking through it.")).toBeVisible();
  },
};
export const UpcomingDesktop: Story = { ...withArt(upcoming, []), ...DESKTOP };
export const UpcomingMobile: Story = { ...withArt(upcoming, []), ...MOBILE };
export const UpcomingMobileLight: Story = { ...withArt(upcoming, []), ...MOBILE_LIGHT };
export const UpcomingNarrow: Story = { ...withArt(upcoming, []), ...NARROW };
export const UpcomingNarrowLight: Story = { ...withArt(upcoming, []), ...NARROW_LIGHT };

/**
 * Upcoming, with nothing written yet and nothing to look back on: Bigfoot in the prep notes card,
 * smaller on a phone, and interview notes folded to one line (BIG-260).
 */
const upcomingEmpty: Story = {
  args: page(northwind, "onsite"),
  play: async ({ canvas, canvasElement }) => expectNotesFolded(canvas, canvasElement),
};
export const UpcomingEmptyDesktop: Story = { ...withArt(upcomingEmpty, ["notebook"]), ...DESKTOP };
export const UpcomingEmptyLight: Story = { ...withArt(upcomingEmpty, ["notebook"]), ...LIGHT };
export const UpcomingEmptyMobile: Story = { ...withArt(upcomingEmpty, ["notebook"]), ...MOBILE };
/** The narrowest phone, 320px: Bigfoot beside the prep notes card's button. */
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

/** Completed with no notes: "How did it go?" with the three fields open. */
const noNotes: Story = {
  args: page(northwind, "screen"),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "How did it go?" })).toBeVisible();
  },
};
export const NoNotesDesktop: Story = { ...withArt(noNotes, []), ...DESKTOP };
export const NoNotesMobile: Story = { ...withArt(noNotes, []), ...MOBILE };
export const NoNotesMobileLight: Story = { ...withArt(noNotes, []), ...MOBILE_LIGHT };
export const NoNotesNarrow: Story = { ...withArt(noNotes, []), ...NARROW };
export const NoNotesNarrowLight: Story = { ...withArt(noNotes, []), ...NARROW_LIGHT };

/** An interview of a Done (Rejected) Application. */
const ofDone: Story = { args: page(brightwater, "deep-dive") };
export const OfDoneApplicationDesktop: Story = { ...ofDone, ...DESKTOP };
export const OfDoneApplicationMobile: Story = { ...ofDone, ...MOBILE };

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
/** The narrowest phone, 320px: the title wraps short of Bigfoot. */
export const NotFoundNarrow: Story = { ...withArt(notFound, ["question-sign"]), ...NARROW };

/** While the interview loads. */
const loading: Story = { render: () => <InterviewPageSkeleton /> };
export const LoadingDesktop: Story = { ...loading, ...DESKTOP };
export const LoadingMobile: Story = { ...loading, ...MOBILE };

/**
 * Unscheduled (BIG-221): "Date TBD" where the date would be, "Upcoming · date TBD", the strip's
 * dashed segment ("Round 3 of 3 · Date TBD" on a phone), prep notes headed "Get ready", and interview
 * notes folded, as it hasn't happened yet.
 */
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
export const DateTbdMobileLight: Story = { ...withArt(dateTbd, []), ...MOBILE_LIGHT };
export const DateTbdNarrow: Story = { ...withArt(dateTbd, []), ...NARROW };
export const DateTbdNarrowLight: Story = { ...withArt(dateTbd, []), ...NARROW_LIGHT };

/**
 * Opened from Add the date (BIG-221): Edit details is open with Date TBD off, ready for the date
 * (BIG-320). Tapping the date opens its calendar, and picking a day keeps Edit details open.
 */
const addTheDate: Story = {
  args: { ...page(harbour, "leadership", unscheduledApplications), editDetails: true },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("switch", { name: "Date TBD" })).not.toBeChecked();
    await userEvent.click(canvas.getByRole("button", { name: "Date, Pick a date" }));
    await userEvent.click(within(await screen.findByRole("grid")).getByText("15"));
    await expect(canvas.getByRole("form", { name: "Edit details" })).toBeVisible();
    await expect(canvas.getByLabelText("Time")).toBeEnabled();
  },
};
export const AddTheDateDesktop: Story = { ...addTheDate, ...DESKTOP };
export const AddTheDateMobile: Story = { ...addTheDate, ...MOBILE };
export const AddTheDateNarrow: Story = { ...addTheDate, ...NARROW };

/** Harbour, Rejected before its Leadership interview was booked: that interview is Abandoned (BIG-222). */
const harbourRejected: Application = { ...harbour, status: "done", outcome: "rejected", done_on: harbour.applied_on, is_waiting: false };

/**
 * Abandoned (BIG-222): "Didn't happen" in a grey badge, "No date", the strip's dashed grey segment
 * ("Round 3 of 3 · Didn't happen" on a phone), prep notes first without "Get ready", and interview
 * notes that can still be added, with nothing asking how it went.
 */
const abandoned: Story = {
  args: page(
    harbourRejected,
    "leadership",
    unscheduledApplications.map((a) => (a.id === "harbour" ? harbourRejected : a)),
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Didn’t happen")[0]).toBeVisible();
    await expect(canvas.getByText("No date")).toBeVisible();
    await expect(canvas.queryByText("Get ready")).not.toBeInTheDocument();
    await expect(canvas.queryByText("How did it go?")).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Add interview notes" })).toBeVisible();
  },
};
export const AbandonedDesktop: Story = { ...abandoned, ...DESKTOP };
export const AbandonedMobile: Story = { ...abandoned, ...MOBILE };

/** Edit details on an Abandoned interview: the Didn't happen switch is on, and turning it off asks for a past date. */
const abandonedEditing: Story = {
  args: { ...abandoned.args, editDetails: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("switch", { name: "Didn’t happen" })).toBeChecked();
    await expect(canvas.queryByRole("switch", { name: "Date TBD" })).not.toBeInTheDocument();
  },
};
export const AbandonedEditingDesktop: Story = { ...abandonedEditing, ...DESKTOP };
export const AbandonedEditingMobile: Story = { ...abandonedEditing, ...MOBILE };
