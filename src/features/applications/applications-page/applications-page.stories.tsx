import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, within } from "storybook/test";
import { applications, DESKTOP, MOBILE, NARROW, PAGE, shortlist, unscheduledApplications, user } from "@/test/pages";
import { ApplicationsPage, ApplicationsPageSkeleton } from "@/features/applications/applications-page/applications-page";

// The applications page, whole, as /applications renders it (BIG-252): each filter at a laptop's
// width and a phone's. The filter and sort come from the URL (`?progress=waiting`), as a story's
// `query` sets them.

const meta = {
  title: "Pages/Applications",
  component: ApplicationsPage,
  args: { user, applications, shortlist: [] },
  ...PAGE,
  parameters: { ...PAGE.parameters, nextjs: { appDirectory: true, navigation: { pathname: "/applications" } } },
} satisfies Meta<typeof ApplicationsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The page opened at `query`, such as `{ progress: "waiting" }`. */
function at(query: Record<string, string>) {
  return { parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/applications", query } } } };
}

/**
 * Add application on the right of the "Applications" heading (BIG-258), a 44 px touch target, and
 * the page's one brand button. On a phone, none: the header's floating + is the one brand button
 * (BIG-271).
 */
async function expectAddInTheHeadingRow(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const brand = [...canvasElement.querySelectorAll<HTMLElement>(".btn-brand")].filter((button) => button.checkVisibility());
  if (canvasElement.ownerDocument.documentElement.clientWidth < 640) {
    await expect(within(canvasElement.querySelector("main")!).queryByRole("link", { name: "Add application" })).not.toBeInTheDocument();
    await expect(brand.map((button) => button.getAttribute("aria-label"))).toEqual(["Add"]);
    return;
  }
  const add = canvas.getByRole("link", { name: "Add application" });
  await expect(add).toHaveClass("btn-brand");
  const box = add.getBoundingClientRect();
  const heading = canvas.getByRole("heading", { level: 1, name: "Applications" }).getBoundingClientRect();
  await expect(box.top).toBeLessThan(heading.bottom);
  await expect(box.bottom).toBeGreaterThan(heading.top);
  await expect(box.left).toBeGreaterThan(heading.right);
  await expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  await expect(brand).toHaveLength(1);
}

/**
 * A phone's list (BIG-259): "Sort: Progress" and "Filter: All" on one row, or wrapped left-aligned,
 * each a 44 px touch target; no column headers, so nothing in a head row to tap; and each row's strip
 * with its "2 of 4" inside the card.
 */
async function expectPhoneList(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const sort = canvas.getByRole("button", { name: "Sort: Progress" });
  const filter = canvas.getByRole("button", { name: "Filter: All" });
  const [s, f] = [sort.getBoundingClientRect(), filter.getBoundingClientRect()];
  await expect(Math.min(s.width, s.height, f.width, f.height)).toBeGreaterThanOrEqual(44);
  if (f.top < s.bottom) await expect(f.left).toBeGreaterThan(s.right);
  else await expect(f.left).toBe(s.left);
  await expect(canvas.queryByRole("columnheader")).not.toBeInTheDocument();
  const card = canvas.getByRole("region", { name: "All applications" }).getBoundingClientRect();
  const labels = canvas.getAllByText(/^\d+ of \d+$/).filter((label) => label.checkVisibility());
  await expect(labels.length).toBeGreaterThan(0);
  await expect(Math.max(...labels.map((label) => label.getBoundingClientRect().right))).toBeLessThanOrEqual(card.right);
}

/** All: In progress applications and Offers, the filter's counts, and a line pointing to Done. */
const all: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Applications" })).toBeVisible();
    await expect(canvas.getByRole("region", { name: "All applications" })).toBeVisible();
    await expect(canvas.getByText("2 Done applications aren’t shown. Pick Done to see them.")).toBeVisible();
    await expect(canvas.queryByRole("switch", { name: "Show done" })).not.toBeInTheDocument();
  },
};
export const AllDesktop: Story = {
  ...all,
  ...DESKTOP,
  play: async (context) => {
    await all.play!(context);
    const filter = context.canvas.getByRole("radiogroup", { name: "Progress" });
    await expect(within(filter).getByRole("radio", { name: /^All \d+$/ })).toBeChecked();
    // The header's pill marks the page; on a phone the header's menu does (BIG-262).
    await expect(context.canvas.getByRole("link", { name: "Applications" })).toHaveAttribute("aria-current", "page");
    await expectAddInTheHeadingRow(context.canvasElement);
  },
};
export const AllMobile: Story = {
  ...all,
  ...MOBILE,
  play: async (context) => {
    await all.play!(context);
    await expectPhoneList(context.canvasElement);
    await expectAddInTheHeadingRow(context.canvasElement);
  },
};
/** The narrowest phone, 320px: nothing scrolls sideways. */
export const AllNarrow: Story = {
  ...all,
  ...NARROW,
  play: async (context) => {
    await all.play!(context);
    const doc = context.canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
    await expectPhoneList(context.canvasElement);
    await expectAddInTheHeadingRow(context.canvasElement);
  },
};

/** Filtered to Waiting: "Showing N of M", announced, Clear filter, and the card named for it. */
const waiting: Story = {
  ...at({ progress: "waiting" }),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "Waiting applications" })).toBeVisible();
    const showing = canvas.getAllByText(/^Showing \d+ of \d+$/).find((status) => status.checkVisibility())!;
    await expect(showing).toHaveAttribute("aria-live", "polite");
    await expect(canvas.getAllByRole("button", { name: "Clear filter" }).some((b) => b.checkVisibility())).toBe(true);
  },
};
export const WaitingDesktop: Story = { ...waiting, ...DESKTOP };
export const WaitingMobile: Story = {
  ...waiting,
  ...MOBILE,
  play: async (context) => {
    await waiting.play!(context);
    await expect(context.canvas.getByRole("button", { name: "Filter: Waiting" })).toBeVisible();
  },
};

/** Just after adding Quillon Learning (BIG-283): All, with its row marked. */
const justAdded: Story = {
  ...at({ added: "quillon" }),
  play: async ({ canvasElement, canvas }) => {
    await expect(canvas.getByRole("region", { name: "All applications" })).toBeVisible();
    await expect(canvasElement.querySelector('tr[data-application-id="quillon"]')).toHaveClass("bg-brand-softer");
  },
};
export const JustAddedDesktop: Story = { ...justAdded, ...DESKTOP };
export const JustAddedMobile: Story = { ...justAdded, ...MOBILE };

/** Filtered to Done: the Done applications, "Showing 2 Done", and no line pointing to them. */
const done: Story = {
  ...at({ progress: "done" }),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: /^Open Brightwater Data\b/ })).toBeVisible();
    await expect(canvas.getAllByText("Showing 2 Done").some((status) => status.checkVisibility())).toBe(true);
    await expect(canvas.queryByText(/aren’t shown/)).not.toBeInTheDocument();
  },
};
export const DoneDesktop: Story = { ...done, ...DESKTOP };
export const DoneMobile: Story = { ...done, ...MOBILE };

/** Unscheduled interviews (BIG-221): Next round · date TBD between Interview scheduled and Waiting, in the filter too. */
export const DateTbdDesktop: Story = {
  ...DESKTOP,
  args: { applications: unscheduledApplications },
  play: async ({ canvas }) => {
    const filter = canvas.getByRole("radiogroup", { name: "Progress" });
    const names = within(filter)
      .getAllByRole("radio")
      .map((item) => item.textContent?.replace(/ \d+$/, ""));
    await expect(names).toEqual(["All", "Interview scheduled", "Next round · date TBD", "Waiting", "Offer", "Done"]);
  },
};

/** No applications at all: Bigfoot and Add your first application, the page's one brand button. */
const none: Story = {
  args: { applications: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Your search starts here" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Add your first application" })).toBeVisible();
    await expect(canvas.queryByRole("link", { name: "Add application" })).not.toBeInTheDocument();
  },
};
export const NoApplicationsDesktop: Story = { ...none, ...DESKTOP };
export const NoApplicationsMobile: Story = { ...none, ...MOBILE };

/** A filter with no matches, which only a stale link can pick: Bigfoot and Clear filter. */
const noMatches: Story = {
  ...at({ progress: "unscheduled" }),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "No Next round · date TBD applications right now" })).toBeVisible();
    await expect(canvas.queryByRole("table")).not.toBeInTheDocument();
  },
};
export const NoMatchesDesktop: Story = { ...noMatches, ...DESKTOP };
export const NoMatchesMobile: Story = { ...noMatches, ...MOBILE };

/** On a phone, the filter's menu, open: All set off first, then each progress value with its count. */
export const FilterMenuMobile: Story = {
  ...at({ progress: "waiting" }),
  ...MOBILE,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Filter: Waiting" }));
    const menu = screen.getByRole("menu", { name: "Filter by progress" });
    await expect(within(menu).getByRole("menuitemradio", { name: /^Waiting/ })).toBeChecked();
    await expect(within(menu).getByRole("menuitemradio", { name: /^All/ })).toBeVisible();
  },
};
/** The menu on the narrowest phone fits on screen. */
export const FilterMenuNarrow: Story = {
  ...FilterMenuMobile,
  ...NARROW,
  play: async (context) => {
    await FilterMenuMobile.play!(context);
    const box = screen.getByRole("menu").getBoundingClientRect();
    await expect(box.left).toBeGreaterThanOrEqual(0);
    await expect(box.right).toBeLessThanOrEqual(context.canvasElement.ownerDocument.documentElement.clientWidth);
  },
};

/** While the applications load: the real heading and filter label, shapes for the rest. */
const loading: Story = {
  render: () => <ApplicationsPageSkeleton />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Applications" })).toBeVisible();
  },
};
export const LoadingDesktop: Story = {
  ...loading,
  ...DESKTOP,
  play: async (context) => {
    await loading.play!(context);
    await expect(context.canvas.getByText("Progress", { selector: "span" })).toBeVisible();
  },
};
export const LoadingMobile: Story = { ...loading, ...MOBILE };

/**
 * The Shortlist (BIG-285) above the table, outside the filter and its counts: the summary line counts
 * only the applications applied to.
 */
const withShortlist: Story = {
  args: { shortlist },
  play: async ({ canvas, canvasElement }) => {
    const card = canvas.getByRole("region", { name: /^Shortlist/ });
    const table = canvas.getByRole("region", { name: "All applications" });
    await expect(card.getBoundingClientRect().bottom).toBeLessThanOrEqual(table.getBoundingClientRect().top);
    await expect(within(table).queryByText("Alder & Finch")).not.toBeInTheDocument();
    await expect(within(card).getAllByRole("button", { name: /^Mark applied/ })).toHaveLength(2);
    await expect(canvas.queryByText(/Shortlisted\b.*·.*In progress/)).not.toBeInTheDocument();
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
export const ShortlistDesktop: Story = { ...withShortlist, ...DESKTOP };
export const ShortlistMobile: Story = { ...withShortlist, ...MOBILE };
export const ShortlistNarrow: Story = { ...withShortlist, ...NARROW };

/** Just after Add to shortlist (BIG-286): the new row marked in the Shortlist card, as the table marks a row just added. */
const justShortlisted: Story = {
  ...at({ added: "alder" }),
  args: { shortlist },
  play: async ({ canvasElement, canvas }) => {
    const card = canvas.getByRole("region", { name: /^Shortlist/ });
    await expect(card.querySelector('li[data-application-id="alder"]')).toHaveClass("bg-brand-softer");
    await expect(card.querySelector('li[data-application-id="kestrel"]')).not.toHaveClass("bg-brand-softer");
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
export const JustShortlistedDesktop: Story = { ...justShortlisted, ...DESKTOP };
export const JustShortlistedMobile: Story = { ...justShortlisted, ...MOBILE };
