import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor, within } from "storybook/test";
import {
  applications,
  bookedApplications,
  brightwater,
  calmApplications,
  DESKTOP,
  fernway,
  kestrel,
  MOBILE,
  NARROW,
  PAGE,
  plinth,
  samples,
  tilth,
  unscheduledApplications,
  user,
} from "@/test/pages";
import { expectShellAddOnly } from "@/test/adds";
import { HomePage, HomePageSkeleton } from "@/features/home/home-page/home-page";

// Home, whole, as /home renders it: every state at a laptop's width and a
// phone's. Today is fixed (src/test/pages.ts), so the Next up card's interview is this afternoon on
// every run.

const meta = {
  title: "Pages/Home",
  component: HomePage,
  args: { user, applications },
  ...PAGE,
  parameters: { ...PAGE.parameters, nextjs: { appDirectory: true, navigation: { pathname: "/home" } } },
} satisfies Meta<typeof HomePage>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * No visible heading or summary line: the page's one h1 is for screen readers, and the first
 * thing on screen in main is a card.
 */
async function expectNoVisibleHeading(canvasElement: HTMLElement) {
  const headings = within(canvasElement).getAllByRole("heading", { level: 1 });
  await expect(headings.map((heading) => heading.textContent)).toEqual(["Home"]);
  await expect(headings[0]).toHaveClass("sr-only");
  await expect(within(canvasElement).queryByText(/to hear back|in the next 2 weeks|awaiting a date/)).not.toBeInTheDocument();
}

/** Home has no applications card: the applications page holds them. */
async function expectNoApplicationsCard(canvasElement: HTMLElement) {
  await expect(within(canvasElement).queryByRole("region", { name: "Applications" })).not.toBeInTheDocument();
}

/**
 * The interviews card: no calendar, a row for each of `names` (the interviews after the next
 * up card's, soonest first), and a link to the interviews page.
 */
async function expectInterviewsCard(canvasElement: HTMLElement, names: RegExp[]) {
  const card = within(canvasElement).getByRole("region", { name: "Interviews" });
  await expect(within(card).queryByRole("table")).not.toBeInTheDocument();
  await expect(within(card).queryByRole("button", { name: "Show month" })).not.toBeInTheDocument();
  const rows = await waitFor(() => {
    const links = within(card).queryAllByRole("link", { name: /^Open interview: / });
    expect(links).toHaveLength(names.length);
    return links;
  });
  await Promise.all(rows.map((row, i) => expect(row).toHaveAccessibleName(names[i])));
  await expect(within(card).getByRole("link", { name: "View all interviews" })).toHaveAttribute("href", "/interviews");
  return card;
}

/**
 * With no next up card the interviews card takes the whole row, leaving no empty column
 * beside it, on wide screens as on a phone.
 */
async function expectFullRow(canvasElement: HTMLElement) {
  const card = within(canvasElement).getByRole("region", { name: "Interviews" });
  const row = card.parentElement!.getBoundingClientRect();
  await expect(card.getBoundingClientRect().width).toBeCloseTo(row.width, 0);
}

/** A new job seeker: no applications, so Bigfoot and a way to add the first. */
const empty: Story = {
  args: { applications: [] },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("link", { name: "Add your first application" })).toBeVisible();
    await expect(canvas.queryByRole("region", { name: "Interviews" })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("link", { name: "See reports" })).not.toBeInTheDocument();
    await expectNoApplicationsCard(canvasElement);
  },
};
export const EmptyDesktop: Story = { ...empty, ...DESKTOP };
export const EmptyMobile: Story = { ...empty, ...MOBILE };

/**
 * Nothing upcoming, here with every application Closed: no next up card, and the interviews card,
 * all quiet, across the whole row.
 */
const nothingUpcoming: Story = {
  args: { applications: [brightwater, plinth] },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole("region", { name: /^Round / })).not.toBeInTheDocument();
    const card = await expectInterviewsCard(canvasElement, []);
    await expect(within(card).getByRole("heading", { name: "All quiet in the woods" })).toBeVisible();
    await expectFullRow(canvasElement);
    await expectNoApplicationsCard(canvasElement);
  },
};
export const NothingUpcomingDesktop: Story = { ...nothingUpcoming, ...DESKTOP };
export const NothingUpcomingMobile: Story = { ...nothingUpcoming, ...MOBILE };

/** Nothing upcoming, with an application waiting to hear back: Bigfoot checks the time. */
const waiting: Story = {
  args: { applications: [fernway, brightwater] },
  play: async ({ canvasElement }) => {
    const card = await expectInterviewsCard(canvasElement, []);
    await expect(within(card).getByRole("heading", { name: "No upcoming interviews" })).toBeVisible();
    await expect(within(card).getByText(/^1 application is waiting to hear back/)).toBeVisible();
    await expectFullRow(canvasElement);
  },
};
export const WaitingDesktop: Story = { ...waiting, ...DESKTOP };
export const WaitingMobile: Story = { ...waiting, ...MOBILE };

/** One interview ahead: the next up card shows it, and the interviews card says nothing else is booked. */
const nextUpOnly: Story = {
  args: { applications: [tilth] },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("region", { name: /Hiring Manager/ })).toBeVisible();
    const card = await expectInterviewsCard(canvasElement, []);
    await expect(within(card).getByText("Nothing else booked yet.")).toBeVisible();
  },
};
export const NextUpOnlyDesktop: Story = { ...nextUpOnly, ...DESKTOP };
export const NextUpOnlyMobile: Story = { ...nextUpOnly, ...MOBILE };

const LINK = "https://autobook.example.com/candidate/availability/0f3a1b2c-4236-4e3c-aa51-59be2e073353";

/** Prep notes holding a link too long for one line: it wraps in the card, and the page never scrolls sideways. */
const longLink: Story = {
  args: {
    applications: [{ ...tilth, interviews: tilth.interviews.map((i) => ({ ...i, prep_notes: `Book via ${LINK} once it's confirmed.` })) }],
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText(LINK, { exact: false })).toBeVisible();
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
export const LongLinkMobile: Story = { ...longLink, ...MOBILE };
export const LongLinkNarrow: Story = { ...longLink, ...NARROW };

/** A job seeker who signed up while onboarding gave samples and kept only their sample applications. */
const samplesOnly: Story = {
  args: { applications: samples },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("region", { name: /^Round / })).toBeVisible();
    await expectNoApplicationsCard(canvasElement);
  },
};
export const SamplesDesktop: Story = { ...samplesOnly, ...DESKTOP };
export const SamplesMobile: Story = { ...samplesOnly, ...MOBILE };

/**
 * A search in flight: Next up is the interview this afternoon, with a takeaway from another
 * application, beside the interviews card, which lists the three after it, soonest first.
 */
const inFlight: Story = {
  play: async ({ canvas, canvasElement }) => {
    const next = canvas.getByRole("region", { name: /Hiring Manager/ });
    await waitFor(() => expect(next).toHaveTextContent(/Next up · today/));
    await expect(next).toHaveTextContent("Tilth Agritech · Head of Engineering");
    await expect(within(next).getByText(/^Lead with the decision/)).toBeVisible();
    const card = await expectInterviewsCard(canvasElement, [
      /^Open interview: Lumen Bio, Technical Deep-Dive, /,
      /^Open interview: Lumen Bio, Leadership, /,
      /^Open interview: Northwind Labs, Onsite Loop, /,
    ]);
    await expect(within(card).queryByText(/Tilth Agritech/)).not.toBeInTheDocument();
    await expectNoApplicationsCard(canvasElement);
    await expectShellAddOnly(canvasElement);
    await expectNoVisibleHeading(canvasElement);
  },
};
export const InFlightDesktop: Story = { ...inFlight, ...DESKTOP };
export const InFlightMobile: Story = { ...inFlight, ...MOBILE };
export const InFlightNarrow: Story = { ...inFlight, ...NARROW };

/** Unscheduled interviews aren't on Home: the interviews page has them under Date TBD. */
const dateTbd: Story = {
  args: { applications: unscheduledApplications },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByText("Date TBD")).not.toBeInTheDocument();
    await expect(canvas.queryByRole("link", { name: /, Date TBD$/ })).not.toBeInTheDocument();
    await expectShellAddOnly(canvasElement);
  },
};
export const DateTbdDesktop: Story = { ...dateTbd, ...DESKTOP };
export const DateTbdMobile: Story = { ...dateTbd, ...MOBILE };
export const DateTbdNarrow: Story = { ...dateTbd, ...NARROW };

const PHONE = { globals: { viewport: { value: "phone", isRotated: false } } } satisfies StoryObj;
const BELOW_SIDEBAR = { globals: { viewport: { value: "belowSidebar", isRotated: false } } } satisfies StoryObj;
const SIDEBAR = { globals: { viewport: { value: "sidebar", isRotated: false } } } satisfies StoryObj;
/** `story` at `viewport`, in dark mode. */
const dark = (story: Story, viewport: { globals: StoryObj["globals"] }): Story => ({
  ...story,
  globals: { ...viewport.globals, theme: "dark" },
});

/**
 * The nudge named `name`: its icon and title on one line, See reports at least 44 px tall and
 * opening Reports, and the page never scrolling sideways. Under 1024 px it sits between the next up
 * card and the interviews card; from there it spans the row under both.
 */
async function expectNudge(canvasElement: HTMLElement, name: string) {
  const nudge = await within(canvasElement).findByRole("region", { name });
  const icon = nudge.querySelector("svg")!.getBoundingClientRect();
  const title = within(nudge).getByRole("heading", { level: 2 }).getBoundingClientRect();
  await expect(title.top).toBeLessThan(icon.bottom);
  const link = within(nudge).getByRole("link", { name: "See reports" });
  await expect(link).toHaveAttribute("href", "/reports");
  await expect(link.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);

  const box = nudge.getBoundingClientRect();
  const next = within(canvasElement)
    .getByRole("region", { name: /Hiring Manager/ })
    .getBoundingClientRect();
  const interviews = within(canvasElement).getByRole("region", { name: "Interviews" }).getBoundingClientRect();
  if (canvasElement.ownerDocument.defaultView!.innerWidth < 1024) {
    await expect(box.top).toBeGreaterThan(next.bottom);
    await expect(box.bottom).toBeLessThan(interviews.top);
  } else {
    await expect(box.top).toBeGreaterThan(Math.max(next.bottom, interviews.bottom));
    await expect(box.left).toBeCloseTo(next.left, 0);
    await expect(box.right).toBeCloseTo(Math.max(next.right, interviews.right), 0);
  }
  return nudge;
}

/** The calendar runs dry first: the weekly target's bar under the detail. */
const nudgeDrySpell: Story = {
  play: async ({ canvasElement }) => {
    const nudge = await expectNudge(canvasElement, "Nothing booked after Nov 29");
    await expect(nudge).toHaveTextContent("You usually get a first interview 9 days after applying. 0 of your 2 sent this week.");
    await expect(within(nudge).getByRole("progressbar", { name: "0 of 2 sent this week" })).toBeVisible();
  },
};
export const NudgeDrySpellDesktop: Story = { ...nudgeDrySpell, ...DESKTOP };
export const NudgeDrySpellSidebar: Story = { ...nudgeDrySpell, ...SIDEBAR };
export const NudgeDrySpellBelowSidebar: Story = { ...nudgeDrySpell, ...BELOW_SIDEBAR };
export const NudgeDrySpellPhone: Story = { ...nudgeDrySpell, ...PHONE };
export const NudgeDrySpellNarrow: Story = { ...nudgeDrySpell, ...NARROW };
export const NudgeDrySpellPhoneDark: Story = dark(nudgeDrySpell, PHONE);
export const NudgeDrySpellNarrowDark: Story = dark(nudgeDrySpell, NARROW);
export const NudgeDrySpellDesktopDark: Story = dark(nudgeDrySpell, DESKTOP);

/** Booked ahead, so the longest Gone quiet application, with no bar. */
const nudgeGoneQuiet: Story = {
  args: { applications: bookedApplications },
  play: async ({ canvasElement }) => {
    const nudge = await expectNudge(canvasElement, "Fernway Health: 13 days since round 1");
    await expect(nudge).toHaveTextContent("Your rounds are usually 5 days apart.");
    await expect(within(nudge).queryByRole("progressbar")).not.toBeInTheDocument();
  },
};
export const NudgeGoneQuietDesktop: Story = { ...nudgeGoneQuiet, ...DESKTOP };
export const NudgeGoneQuietPhone: Story = { ...nudgeGoneQuiet, ...PHONE };
export const NudgeGoneQuietNarrow: Story = { ...nudgeGoneQuiet, ...NARROW };

/** Nothing Gone quiet, so the Ghosted ones, counted. */
const nudgeGhosted: Story = {
  args: { applications: [...calmApplications, kestrel] },
  play: async ({ canvasElement }) => {
    const nudge = await expectNudge(canvasElement, "1 application is Ghosted");
    await expect(nudge).toHaveTextContent("Past your usual 23 days for a reply.");
    await expect(within(nudge).queryByRole("progressbar")).not.toBeInTheDocument();
  },
};
export const NudgeGhostedDesktop: Story = { ...nudgeGhosted, ...DESKTOP };
export const NudgeGhostedPhone: Story = { ...nudgeGhosted, ...PHONE };
export const NudgeGhostedNarrow: Story = { ...nudgeGhosted, ...NARROW };

/** Nothing past the usual wait, so the weekly target, not yet met, with its bar. */
const nudgeWeeklyTarget: Story = {
  args: { applications: calmApplications },
  play: async ({ canvasElement }) => {
    const nudge = await expectNudge(canvasElement, "0 of 2 sent this week");
    await expect(nudge).toHaveTextContent("At your rates, one offer takes about 6 applications.");
    await expect(within(nudge).getByRole("progressbar", { name: "0 of 2 sent this week" })).toBeVisible();
  },
};
export const NudgeWeeklyTargetDesktop: Story = { ...nudgeWeeklyTarget, ...DESKTOP };
export const NudgeWeeklyTargetPhone: Story = { ...nudgeWeeklyTarget, ...PHONE };
export const NudgeWeeklyTargetNarrowDark: Story = dark(nudgeWeeklyTarget, NARROW);

/** No Offer yet, so no weekly target, and nothing else applies: no nudge. */
const nudgeNone: Story = {
  args: { applications: calmApplications.filter((app) => app.id !== "cobalt") },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("region", { name: "Interviews" })).toBeVisible();
    await expect(canvas.queryByRole("link", { name: "See reports" })).not.toBeInTheDocument();
  },
};
export const NudgeNoneDesktop: Story = { ...nudgeNone, ...DESKTOP };
export const NudgeNonePhone: Story = { ...nudgeNone, ...PHONE };

/** While the applications load: the next up card beside the interviews card, in skeleton shapes. */
const loading: Story = {
  render: () => <HomePageSkeleton />,
  play: async ({ canvas, canvasElement }) => {
    await expectNoVisibleHeading(canvasElement);
    await expect(canvas.getByRole("heading", { level: 2, name: "Interviews" })).toBeVisible();
    await expect(canvas.queryByRole("heading", { level: 2, name: "Applications" })).not.toBeInTheDocument();
  },
};
export const LoadingDesktop: Story = { ...loading, ...DESKTOP };
export const LoadingMobile: Story = { ...loading, ...MOBILE };
