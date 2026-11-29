import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor, within } from "storybook/test";
import {
  applications,
  brightwater,
  DESKTOP,
  everyGroupApplications,
  MOBILE,
  NARROW,
  PAGE,
  plinth,
  samples,
  unscheduledApplications,
  user,
} from "@/test/pages";
import { HomePage, HomePageSkeleton } from "@/features/home/home-page/home-page";

// Home, whole, as /home renders it (BIG-203): every state at a laptop's width and a
// phone's. "Today" is fixed (src/test/pages.ts), so the calendar opens on November 2026 and the Next
// up card's interview is this afternoon on every run.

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
 * On wide screens the two cards' adds look the same (BIG-258): secondary, with a +, on the right of
 * their card's heading row, each a 44 px touch target, and Home has no brand button: it's for reading
 * what's next. On a phone the cards have no adds; the header's floating + is the one brand button
 * (BIG-271).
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
  await expectAddInHeadingRow(canvasElement, "Applications", "Add application");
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

/** A new job seeker who deleted the samples: no applications, and nothing on the calendar. */
const empty: Story = {
  args: { applications: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Add your first application" })).toBeVisible();
    await expect(canvas.getByText("All quiet in the woods")).toBeVisible();
  },
};
export const EmptyDesktop: Story = { ...empty, ...DESKTOP };
export const EmptyMobile: Story = { ...empty, ...MOBILE };

/** Every application Done, none an Offer (BIG-253): Bigfoot hugging a folder, and one brand button. */
const allDone: Story = {
  args: { applications: [brightwater, plinth] },
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Applications" });
    await expect(within(card).getByRole("heading", { name: "Every application is wrapped up" })).toBeVisible();
    await expect(within(card).getAllByRole("link", { name: "Add application" })).toHaveLength(1);
    await expect(within(card).getByRole("link", { name: "View all 2 Done applications" })).toBeVisible();
  },
};
export const AllDoneDesktop: Story = { ...allDone, ...DESKTOP };
export const AllDoneMobile: Story = { ...allDone, ...MOBILE };

/** A new job seeker's first look: only sample applications, grouped on the applications card. */
const samplesOnly: Story = {
  args: { applications: samples },
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Applications" });
    await expect(within(within(card).getByRole("list")).getAllByRole("link").length).toBeGreaterThan(0);
  },
};
export const SamplesDesktop: Story = { ...samplesOnly, ...DESKTOP };
export const SamplesMobile: Story = { ...samplesOnly, ...MOBILE };

/**
 * A search in flight: applications Waiting, Interviewing and at Offer; Next up is the interview this
 * afternoon, with a takeaway from another application; the calendar has past and upcoming interviews.
 */
const inFlight: Story = {
  play: async ({ canvas, canvasElement }) => {
    const next = canvas.getByRole("region", { name: /Hiring Manager/ });
    await waitFor(() => expect(next).toHaveTextContent(/Next up · today/));
    await expect(next).toHaveTextContent("Tilth Agritech · Head of Engineering");
    await expect(within(next).getByText(/^Lead with the decision/)).toBeVisible();
    // The applications card: a row per progress group, Done left out.
    const card = canvas.getByRole("region", { name: "Applications" });
    await expect(within(card).getByRole("link", { name: /^Show the 3 applications with an interview scheduled\./ })).toBeVisible();
    await expect(within(card).queryByText(/^Done/)).not.toBeInTheDocument();
    await expectMatchingAdds(canvasElement);
    await expectNoVisibleHeading(canvasElement);
  },
};
export const InFlightDesktop: Story = { ...inFlight, ...DESKTOP };
export const InFlightMobile: Story = { ...inFlight, ...MOBILE };
/** The narrowest phone, 320px: Bigfoot still hangs right of the title. */
export const InFlightNarrow: Story = { ...inFlight, ...NARROW };

/**
 * Unscheduled interviews (BIG-221): Harbour's "Next round · date TBD" after Waiting, Northwind's
 * "+1 later", and a Date TBD group ending the agenda.
 */
const dateTbd: Story = {
  args: { applications: unscheduledApplications },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("link", { name: /^Open Harbour Analytics, Senior Engineering Manager\./ })).toBeVisible();
    await expect(await canvas.findByRole("region", { name: "Date TBD" })).toBeVisible();
    await expectMatchingAdds(canvasElement);
  },
};
export const DateTbdDesktop: Story = { ...dateTbd, ...DESKTOP };
export const DateTbdMobile: Story = { ...dateTbd, ...MOBILE };
export const DateTbdNarrow: Story = { ...dateTbd, ...NARROW };

/**
 * Every progress group on the applications card (BIG-253): Interview scheduled, Next round · date
 * TBD and Offer with one application each opening it, and Waiting's four, three names then "+1 more",
 * opening the applications list filtered to Waiting. "View all" is in the heading on wide screens,
 * at the card's foot on a phone.
 */
const everyGroup: Story = {
  args: { applications: everyGroupApplications },
  play: async ({ canvas, canvasElement }) => {
    const card = canvas.getByRole("region", { name: "Applications" });
    const rows = within(within(card).getByRole("list")).getAllByRole("link");
    // Each row's name: where it goes, then what it shows.
    await expect(rows.map((row) => row.textContent?.split(". ")[0])).toEqual([
      "Show the 3 applications with an interview scheduled",
      "Open Harbour Analytics, Senior Engineering Manager",
      "Show the 4 Waiting applications",
      "Open Cobalt Genomics, Engineering Manager, Web",
    ]);
    await expect(rows[2]).toHaveAttribute("href", "/applications?progress=waiting");
    await expect(rows[2]).toHaveTextContent(/\+1 more$/);
    const viewAll = within(card).getAllByRole("link", { name: /^View all 9 applications/ });
    await expect(viewAll.filter((link) => link.checkVisibility())).toHaveLength(1);
    // Each row and View all is a 44px touch target.
    const heights = [...rows, ...viewAll.filter((link) => link.checkVisibility())].map((target) => target.getBoundingClientRect().height);
    await expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    await expectMatchingAdds(canvasElement);
  },
};
export const EveryGroupDesktop: Story = { ...everyGroup, ...DESKTOP };
export const EveryGroupMobile: Story = { ...everyGroup, ...MOBILE };
/** The narrowest phone, 320px: the names wrap rather than overflow. */
export const EveryGroupNarrow: Story = { ...everyGroup, ...NARROW };

/** While the applications load. */
const loading: Story = {
  render: () => <HomePageSkeleton />,
  play: async ({ canvas, canvasElement }) => {
    await expectNoVisibleHeading(canvasElement);
    await expect(canvas.getByRole("heading", { level: 2, name: "Applications" })).toBeVisible();
  },
};
export const LoadingDesktop: Story = { ...loading, ...DESKTOP };
export const LoadingMobile: Story = { ...loading, ...MOBILE };
