import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor, within } from "storybook/test";
import { applications, brightwater, DESKTOP, MOBILE, NARROW, PAGE, plinth, samples, unscheduledApplications, user } from "@/test/pages";
import { HomePage, HomePageSkeleton } from "./home-page";

// Home, whole, as /home renders it (BIG-203): every state at a laptop's width and a
// phone's. "Today" is fixed (src/test/pages.ts), so the calendar opens on November 2026 and the Next
// up card's Interview is this afternoon on every run.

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
 * Home's one add is the Interviews card's (BIG-258): secondary, with a +, on the right of its
 * heading row, the + alone on a phone with the label as its name, a 44 px touch target. Home has no
 * Applications card (BIG-269), so no Add Application, and no brand button: it's for reading what's next.
 */
async function expectInterviewsAddOnly(canvasElement: HTMLElement) {
  await expect(within(canvasElement).queryByRole("region", { name: "Applications" })).not.toBeInTheDocument();
  await expect(within(canvasElement).queryByRole("link", { name: "Add Application" })).not.toBeInTheDocument();
  const card = within(canvasElement).getByRole("region", { name: "Interviews" });
  const add = within(card).getByRole("link", { name: "Add Interview" });
  await expect(add).toHaveClass("btn-secondary");
  const box = add.getBoundingClientRect();
  const heading = within(card).getByRole("heading", { level: 2, name: "Interviews" }).getBoundingClientRect();
  await expect(box.top).toBeLessThan(heading.bottom);
  await expect(box.bottom).toBeGreaterThan(heading.top);
  await expect(box.right).toBeGreaterThan(card.getBoundingClientRect().right - 32);
  await expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  await expect(add.scrollWidth).toBeLessThanOrEqual(add.clientWidth);
  await expect(canvasElement.querySelectorAll(".btn-brand")).toHaveLength(0);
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

/**
 * With no card beside it (BIG-269), the Interviews card stands alone, centred in the page at a
 * form's width at most: not a narrow column on the right with nothing on its left.
 */
async function expectInterviewsAlone(canvasElement: HTMLElement) {
  const card = within(canvasElement).getByRole("region", { name: "Interviews" }).getBoundingClientRect();
  const main = within(canvasElement).getByRole("main").getBoundingClientRect();
  await expect(card.width).toBeLessThanOrEqual(768);
  await expect(Math.abs(card.left - main.left - (main.right - card.right))).toBeLessThanOrEqual(1);
}

/** The Next up card comes first: beside the Interviews card on wide screens, above it on a phone. */
async function expectNextUpFirst(canvasElement: HTMLElement) {
  const next = within(canvasElement)
    .getByRole("region", { name: /Hiring Manager/ })
    .getBoundingClientRect();
  const interviews = within(canvasElement).getByRole("region", { name: "Interviews" }).getBoundingClientRect();
  const beside = next.right <= interviews.left;
  await expect(beside || next.bottom <= interviews.top).toBe(true);
}

/**
 * A new job seeker who deleted the samples: no Applications, so Home opens on Bigfoot and "Add your
 * first Application" beside an empty calendar.
 */
const empty: Story = {
  args: { applications: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Your search starts here" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Add your first Application" })).toBeVisible();
    await expect(canvas.getByText("All quiet in the woods")).toBeVisible();
  },
};
export const EmptyDesktop: Story = { ...empty, ...DESKTOP };
export const EmptyMobile: Story = { ...empty, ...MOBILE };

/** Every Application Done, none an Offer: no Interview ahead, so the Interviews card stands alone. */
const allDone: Story = {
  args: { applications: [brightwater, plinth] },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole("heading", { name: "Every Application is wrapped up" })).not.toBeInTheDocument();
    await expectInterviewsAddOnly(canvasElement);
    await expectInterviewsAlone(canvasElement);
  },
};
export const AllDoneDesktop: Story = { ...allDone, ...DESKTOP };
export const AllDoneMobile: Story = { ...allDone, ...MOBILE };

/** A new job seeker's first look: only Sample Applications, their next Interview up first. */
const samplesOnly: Story = {
  args: { applications: samples },
  play: async ({ canvasElement }) => {
    await expectInterviewsAddOnly(canvasElement);
  },
};
export const SamplesDesktop: Story = { ...samplesOnly, ...DESKTOP };
export const SamplesMobile: Story = { ...samplesOnly, ...MOBILE };

/**
 * A search in flight: Next up is the Interview this afternoon, with a takeaway from another
 * Application; the calendar has past and upcoming Interviews.
 */
const inFlight: Story = {
  play: async ({ canvas, canvasElement }) => {
    const next = canvas.getByRole("region", { name: /Hiring Manager/ });
    await waitFor(() => expect(next).toHaveTextContent(/Next up · today/));
    await expect(next).toHaveTextContent("Tilth Agritech · Head of Engineering");
    await expect(within(next).getByText(/^Lead with the decision/)).toBeVisible();
    await expectNextUpFirst(canvasElement);
    await expectInterviewsAddOnly(canvasElement);
    await expectNoVisibleHeading(canvasElement);
  },
};
export const InFlightDesktop: Story = { ...inFlight, ...DESKTOP };
export const InFlightMobile: Story = { ...inFlight, ...MOBILE };
/** The narrowest phone, 320px: Bigfoot still hangs right of the title. */
export const InFlightNarrow: Story = { ...inFlight, ...NARROW };

/** Unscheduled Interviews (BIG-221): a Date TBD group ending the agenda. */
const dateTbd: Story = {
  args: { applications: unscheduledApplications },
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByRole("region", { name: "Date TBD" })).toBeVisible();
    await expectInterviewsAddOnly(canvasElement);
  },
};
export const DateTbdDesktop: Story = { ...dateTbd, ...DESKTOP };
export const DateTbdMobile: Story = { ...dateTbd, ...MOBILE };
export const DateTbdNarrow: Story = { ...dateTbd, ...NARROW };

/** While the Applications load: the Interviews card alone, its heading real. */
const loading: Story = {
  render: () => <HomePageSkeleton />,
  play: async ({ canvas, canvasElement }) => {
    await expectNoVisibleHeading(canvasElement);
    await expect(canvas.getByRole("heading", { level: 2, name: "Interviews" })).toBeVisible();
    await expect(canvas.queryByRole("heading", { level: 2, name: "Applications" })).not.toBeInTheDocument();
    await expectInterviewsAlone(canvasElement);
  },
};
export const LoadingDesktop: Story = { ...loading, ...DESKTOP };
export const LoadingMobile: Story = { ...loading, ...MOBILE };
