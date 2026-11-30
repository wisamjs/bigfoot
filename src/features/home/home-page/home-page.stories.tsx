import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor, within } from "storybook/test";
import {
  applications,
  brightwater,
  DESKTOP,
  fernway,
  MOBILE,
  NARROW,
  PAGE,
  plinth,
  samples,
  tilth,
  unscheduledApplications,
  user,
} from "@/test/pages";
import { HomePage, HomePageSkeleton } from "@/features/home/home-page/home-page";

// Home, whole, as /home renders it (BIG-203): every state at a laptop's width and a
// phone's. "Today" is fixed (src/test/pages.ts), so the Next up card's interview is this afternoon on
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
 * On wide screens the interviews card's add is secondary, with a +, on the right of its heading row,
 * a 44 px touch target (BIG-258), and Home has no brand button: it's for reading what's next. On a
 * phone the card has no add; the header's floating + is the one brand button (BIG-271).
 */
async function expectMatchingAdds(canvasElement: HTMLElement) {
  const brand = [...canvasElement.querySelectorAll<HTMLElement>(".btn-brand")].filter((button) => button.checkVisibility());
  if (canvasElement.ownerDocument.documentElement.clientWidth < 640) {
    const main = within(canvasElement.querySelector("main")!);
    await expect(main.queryByRole("link", { name: "Add application" })).not.toBeInTheDocument();
    await expect(main.queryByRole("link", { name: "Add interview" })).not.toBeInTheDocument();
    await expect(brand.map((button) => button.getAttribute("aria-label"))).toEqual(["Add"]);
    return;
  }
  await expectAddInHeadingRow(canvasElement, "Interviews", "Add interview");
  await expect(brand).toHaveLength(0);
}

/**
 * No visible heading or summary line (BIG-262): the page's one h1, "Home", is for screen readers,
 * and the first thing on screen in main is a card.
 */
async function expectNoVisibleHeading(canvasElement: HTMLElement) {
  const headings = within(canvasElement).getAllByRole("heading", { level: 1 });
  await expect(headings.map((heading) => heading.textContent)).toEqual(["Home"]);
  await expect(headings[0]).toHaveClass("sr-only");
  await expect(within(canvasElement).queryByText(/to hear back|in the next 2 weeks|awaiting a date/)).not.toBeInTheDocument();
}

async function expectAddInHeadingRow(canvasElement: HTMLElement, title: string, name: string) {
  const card = within(canvasElement).getByRole("region", { name: title });
  const add = within(card).getByRole("link", { name });
  await expect(add).toHaveClass("btn-secondary");
  const box = add.getBoundingClientRect();
  const heading = within(card).getByRole("heading", { level: 2, name: title }).getBoundingClientRect();
  await expect(box.top).toBeLessThan(heading.bottom);
  await expect(box.bottom).toBeGreaterThan(heading.top);
  await expect(box.right).toBeGreaterThan(card.getBoundingClientRect().right - 32);
  await expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  await expect(add.scrollWidth).toBeLessThanOrEqual(add.clientWidth);
}

/** Home has no applications card (BIG-269): the applications page holds them. */
async function expectNoApplicationsCard(canvasElement: HTMLElement) {
  await expect(within(canvasElement).queryByRole("region", { name: "Applications" })).not.toBeInTheDocument();
}

/**
 * The interviews card (BIG-269): no calendar, a row for each of `names` (the interviews after the next
 * up card's, soonest first), and "View all interviews" to the interviews page.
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
 * With no next up card the interviews card takes the whole row (BIG-269), leaving no empty column
 * beside it, on wide screens as on a phone.
 */
async function expectFullRow(canvasElement: HTMLElement) {
  const card = within(canvasElement).getByRole("region", { name: "Interviews" });
  const row = card.parentElement!.getBoundingClientRect();
  await expect(card.getBoundingClientRect().width).toBeCloseTo(row.width, 0);
}

/** A new job seeker who deleted the samples: no applications, so Bigfoot and a way to add the first. */
const empty: Story = {
  args: { applications: [] },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("link", { name: "Add your first application" })).toBeVisible();
    await expect(canvas.queryByRole("region", { name: "Interviews" })).not.toBeInTheDocument();
    await expectNoApplicationsCard(canvasElement);
  },
};
export const EmptyDesktop: Story = { ...empty, ...DESKTOP };
export const EmptyMobile: Story = { ...empty, ...MOBILE };

/**
 * Nothing upcoming, here with every application Done: no next up card, and the interviews card,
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

/** A new job seeker's first look: only sample applications. */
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
    await expectMatchingAdds(canvasElement);
    await expectNoVisibleHeading(canvasElement);
  },
};
export const InFlightDesktop: Story = { ...inFlight, ...DESKTOP };
export const InFlightMobile: Story = { ...inFlight, ...MOBILE };
/** The narrowest phone, 320px: nothing scrolls sideways. */
export const InFlightNarrow: Story = { ...inFlight, ...NARROW };

/** Unscheduled interviews (BIG-221) aren't on Home: the interviews page has them under Date TBD. */
const dateTbd: Story = {
  args: { applications: unscheduledApplications },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByText("Date TBD")).not.toBeInTheDocument();
    await expect(canvas.queryByRole("link", { name: /, Date TBD$/ })).not.toBeInTheDocument();
    await expectMatchingAdds(canvasElement);
  },
};
export const DateTbdDesktop: Story = { ...dateTbd, ...DESKTOP };
export const DateTbdMobile: Story = { ...dateTbd, ...MOBILE };
export const DateTbdNarrow: Story = { ...dateTbd, ...NARROW };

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
