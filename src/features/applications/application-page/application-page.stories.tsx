import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { nextInterview, prepLookBack, type Application } from "@/lib/applications";
import { thisProcess, usualWait } from "@/lib/reports";
import {
  applications,
  brightwater,
  cobalt,
  DESKTOP,
  fernway,
  fewHeardBack,
  ghostedApplications,
  harbour,
  kestrel,
  lumen,
  marlow,
  MOBILE,
  northwindWithPanel,
  PAGE,
  NARROW,
  quillon,
  postings,
  processApplications,
  tilth,
  unscheduledApplications,
  user,
} from "@/test/pages";
import {
  ApplicationNotFoundPage,
  ApplicationPage,
  ApplicationPageSkeleton,
  PostingNotFoundPage,
  PostingPage,
} from "@/features/applications/application-page/application-page";

// An application's page, whole, as /applications/[id] renders it, at a laptop's width and
// a phone's. Server Actions are mocked (src/app/applications/__mocks__/actions.ts); "today" is fixed
// (src/test/pages.ts). The look back and This process are worked out from every application, as the route does.

/** The page's props for `app`, as the route works them out. */
function page(app: Application, all = applications) {
  const next = nextInterview(app);
  return { app, lookBack: next ? prepLookBack(all, app, next) : undefined, usual: usualWait(all), process: thisProcess(all, app) };
}

const thisProcessCard = (canvas: ReturnType<typeof within>) => within(canvas.getByRole("region", { name: "This process" }));

/** The page scrolls only down. */
async function expectNoSideScroll(canvasElement: HTMLElement) {
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
}

const meta = {
  title: "Pages/Application",
  component: ApplicationPage,
  args: { user, ...page(lumen) },
  ...PAGE,
} satisfies Meta<typeof ApplicationPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** No interviews yet, as a just-added application opens from its toast's Open: Bigfoot and a first Add interview. */
const noInterviews: Story = {
  args: page(quillon),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "No interviews yet" })).toBeVisible();
  },
};
export const NoInterviewsDesktop: Story = { ...noInterviews, ...DESKTOP };
export const NoInterviewsMobile: Story = { ...noInterviews, ...MOBILE };

/** Waiting to hear back after its one interview: nothing scheduled. */
const waiting: Story = {
  args: page(fernway),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Fernway Health" })).toBeVisible();
    await expect(canvas.getByRole("list", { name: "Completed" })).toBeVisible();
    // "← Applications", back to the applications list.
    await expect(within(canvas.getByRole("main")).getByRole("link", { name: "Applications" })).toHaveAttribute("href", "/applications");
  },
};
export const WaitingDesktop: Story = { ...waiting, ...DESKTOP };
export const WaitingMobile: Story = { ...waiting, ...MOBILE };

/**
 * In flight: two completed Rounds, the next in the next up card with its takeaways (this
 * application's Hiring Manager, and Brightwater Data's Deep-Dive) and They asked last time, and one later.
 */
const inFlight: Story = {
  play: async ({ canvas }) => {
    const next = within(canvas.getByRole("region", { name: "Round 3 · Technical Deep-Dive" }));
    await expect(next.getAllByRole("listitem").length).toBeGreaterThan(0);
    await expect(next.getByText("Draw the system before talking through it.")).toBeVisible();
    await expect(canvas.getByRole("list", { name: "Completed" })).toBeVisible();
  },
};
export const InFlightDesktop: Story = { ...inFlight, ...DESKTOP };
export const InFlightMobile: Story = { ...inFlight, ...MOBILE };

/** An Offer, with its outcome card and note. */
const offer: Story = {
  args: page(cobalt),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Offer letter by Friday. Start date flexible.")).toBeVisible();
  },
};
export const OfferDesktop: Story = { ...offer, ...DESKTOP };
export const OfferMobile: Story = { ...offer, ...MOBILE };

/** Rejected, with its outcome card and outcome note. */
const rejected: Story = {
  args: page(brightwater),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("They went with an internal candidate.")).toBeVisible();
  },
};
export const RejectedDesktop: Story = { ...rejected, ...DESKTOP };
export const RejectedMobile: Story = { ...rejected, ...MOBILE };

/** Ghosted: past the job seeker's usual wait with no reply, and a prompt to close it as No response. */
const ghosted: Story = {
  args: page(kestrel, ghostedApplications),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Ghosted · 34 days")).toBeVisible();
    await expect(canvas.getByText("No reply in 34 days. Close as No response?")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Close as No response, Kestrel Freight" })).toBeVisible();
  },
};
export const GhostedDesktop: Story = { ...ghosted, ...DESKTOP };
export const GhostedMobile: Story = { ...ghosted, ...MOBILE };
export const GhostedNarrow: Story = { ...ghosted, ...NARROW };

export const GhostedFewHeardBack: Story = { ...ghosted, ...DESKTOP, args: page(kestrel, fewHeardBack) };

export const AppliedWithinUsualWait: Story = {
  ...DESKTOP,
  args: page(quillon, ghostedApplications),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Applied · 5 days")).toBeVisible();
    await expect(canvas.queryByText(/^No reply in/)).not.toBeInTheDocument();
  },
};

/** In progress, two rounds in: This process with its timeline, chance of an Offer, and Next up. */
const inProgress: Story = {
  args: page(marlow, processApplications),
  play: async ({ canvas, canvasElement }) => {
    const card = thisProcessCard(canvas);
    await expect(card.getByText("Chance of an offer")).toBeVisible();
    await expect(card.getByText("20%")).toBeVisible();
    await expect(card.getByText("1 of 4")).toBeVisible();
    await expect(card.getByRole("link", { name: "Compare in reports" })).toHaveAttribute("href", "/reports?tab=progress");
    await expectNoSideScroll(canvasElement);
  },
};
export const InProgressDesktop: Story = { ...inProgress, ...DESKTOP };
export const InProgressMobile: Story = {
  ...inProgress,
  ...MOBILE,
  play: async (context) => {
    await inProgress.play!(context);
    const card = thisProcessCard(context.canvas);
    // A list of rows in place of the timeline, and the blocks stacked.
    await expect(card.getByText("Round 1 → 2")).toBeVisible();
    await expect(card.getByText("1 of 4").getBoundingClientRect().top).toBeGreaterThan(
      card.getByText("20%").getBoundingClientRect().bottom,
    );
  },
};
export const InProgressNarrow: Story = { ...InProgressMobile, ...NARROW };

/** Waiting more than twice the usual gap between rounds: the gap since round 1 in the warning colour. */
const goneQuiet: Story = {
  args: page(fernway, processApplications),
  play: async ({ canvas, canvasElement }) => {
    const card = thisProcessCard(canvas);
    await expect(
      within(card.getByRole("list", { name: "Timeline" })).getByText("Since round 1: 13 days quiet, usually 5"),
    ).toBeInTheDocument();
    await expect(card.queryByText(/^Next up/)).not.toBeInTheDocument();
    await expectNoSideScroll(canvasElement);
  },
};
export const GoneQuietDesktop: Story = {
  ...goneQuiet,
  ...DESKTOP,
  play: async (context) => {
    await goneQuiet.play!(context);
    await expect(thisProcessCard(context.canvas).getByText("13 days quiet")).toBeVisible();
  },
};
export const GoneQuietMobile: Story = {
  ...goneQuiet,
  ...MOBILE,
  play: async (context) => {
    await goneQuiet.play!(context);
    await expect(thisProcessCard(context.canvas).getByText("13 days · usually 5")).toBeVisible();
  },
};
export const GoneQuietNarrow: Story = { ...GoneQuietMobile, ...NARROW };

/** Done with an Offer: the timeline ends at it, with no chance of an offer. */
const done: Story = {
  args: page(cobalt, processApplications),
  play: async ({ canvas, canvasElement }) => {
    const card = thisProcessCard(canvas);
    await expect(within(card.getByRole("list", { name: "Timeline" })).getByText("Offer, Nov 17")).toBeInTheDocument();
    await expect(card.queryByText("Chance of an offer")).not.toBeInTheDocument();
    await expectNoSideScroll(canvasElement);
  },
};
export const DoneDesktop: Story = { ...done, ...DESKTOP };
export const DoneMobile: Story = { ...done, ...MOBILE };

/** An interview this afternoon but none Completed yet, so nothing to report: no This process card. */
const noCompletedInterview: Story = {
  args: page(tilth, processApplications),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Tilth Agritech" })).toBeVisible();
    await expect(canvas.queryByRole("region", { name: "This process" })).not.toBeInTheDocument();
  },
};
export const NoCompletedInterviewDesktop: Story = { ...noCompletedInterview, ...DESKTOP };
export const NoCompletedInterviewMobile: Story = { ...noCompletedInterview, ...MOBILE };

/** A deleted application, a malformed id or another job seeker's: links to the job seeker's own. */
const notFound: Story = {
  render: () => (
    <ApplicationNotFoundPage user={user} applications={applications.map(({ id, company, title }) => ({ id, company, title }))} />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Application not found" })).toBeVisible();
  },
};
export const NotFoundDesktop: Story = { ...notFound, ...DESKTOP };
export const NotFoundMobile: Story = { ...notFound, ...MOBILE };

/** While the application loads. */
const loading: Story = { render: () => <ApplicationPageSkeleton /> };
export const LoadingDesktop: Story = { ...loading, ...DESKTOP };
export const LoadingMobile: Story = { ...loading, ...MOBILE };

/** Through to the next round with no date yet. */
const dateTbd: Story = {
  args: page(harbour, unscheduledApplications),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Next round · date TBD")).toBeVisible();
    const next = canvas.getByRole("region", { name: "Round 3 · Leadership" });
    await expect(within(next).getByRole("link", { name: "Add the date" })).toBeVisible();
    await expect(within(next).getByText(/Ask who I’d be meeting next/)).toBeVisible();
  },
};
export const DateTbdDesktop: Story = { ...dateTbd, ...DESKTOP };
export const DateTbdMobile: Story = { ...dateTbd, ...MOBILE };

/** A Scheduled interview ahead, then one with no date: still Interview scheduled, Later lists it as Date TBD. */
const laterDateTbd: Story = {
  args: page(northwindWithPanel, unscheduledApplications),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Interview scheduled")).toBeVisible();
    await expect(within(canvas.getByRole("list", { name: "Later" })).getByText("Date TBD")).toBeVisible();
  },
};
export const LaterDateTbdDesktop: Story = { ...laterDateTbd, ...DESKTOP };
export const LaterDateTbdMobile: Story = { ...laterDateTbd, ...MOBILE };

/** A posting's page. On a phone Mark applied stays out of ⋯, full width under the heading. */
const posting: Story = {
  render: () => <PostingPage user={user} posting={postings[0]} />,
  play: async ({ canvas, canvasElement }) => {
    const main = canvas.getByRole("heading", { level: 1 }).closest("main")!;
    await expect(main).toHaveTextContent("Saved Nov 17");
    await expect(within(main).getByRole("link", { name: "Postings" })).toHaveAttribute("href", "/postings");
    await expect(canvas.getByRole("button", { name: /^Mark applied/ })).toBeVisible();
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
export const PostingDesktop: Story = {
  ...posting,
  ...DESKTOP,
  play: async (context) => {
    await posting.play!(context);
    const nav = context.canvas.getByRole("navigation", { name: "Signed in" });
    await expect(within(nav).getByRole("link", { name: "Postings" })).toHaveAttribute("aria-current", "page");
  },
};
/** On a phone Mark applied is full width under the heading, out of ⋯. */
const postingPhone: Story = {
  ...posting,
  play: async (context) => {
    await posting.play!(context);
    const heading = context.canvas.getByRole("heading", { level: 1 });
    const markApplied = context.canvas.getByRole("button", { name: /^Mark applied/ }).getBoundingClientRect();
    await expect(markApplied.top).toBeGreaterThan(heading.getBoundingClientRect().bottom);
    await expect(markApplied.width).toBeGreaterThan(heading.parentElement!.getBoundingClientRect().width - 1);
  },
};
export const PostingMobile: Story = { ...postingPhone, ...MOBILE };
export const PostingNarrow: Story = { ...postingPhone, ...NARROW };

/** A deleted posting, a malformed id, and another job seeker's posting all get the not-found page. */
const postingNotFound: Story = {
  render: () => <PostingNotFoundPage user={user} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Posting not found" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Back to postings" })).toHaveAttribute("href", "/postings");
  },
};
export const PostingNotFoundDesktop: Story = { ...postingNotFound, ...DESKTOP };
export const PostingNotFoundMobile: Story = { ...postingNotFound, ...MOBILE };
