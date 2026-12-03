import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import {
  applications,
  DESKTOP,
  fewHeardBack,
  ghostedApplications,
  MOBILE,
  NARROW,
  PAGE,
  unscheduledApplications,
  user,
} from "@/test/pages";
import { expectShellAddOnly } from "@/test/adds";
import { ApplicationsPage, ApplicationsPageSkeleton } from "@/features/applications/applications-page/applications-page";

// The applications page, whole, as /applications renders it: each filter at a laptop's
// width and a phone's. The filter and sort come from the URL (`?progress=waiting`), as a story's
// `query` sets them.

const meta = {
  title: "Pages/Applications",
  component: ApplicationsPage,
  args: { user, applications },
  ...PAGE,
  parameters: { ...PAGE.parameters, nextjs: { appDirectory: true, navigation: { pathname: "/applications" } } },
} satisfies Meta<typeof ApplicationsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The line under the page's heading. */
function summaryLine(canvas: ReturnType<typeof within>) {
  return canvas.getByRole("heading", { level: 1, name: "Applications" }).nextElementSibling as HTMLElement;
}

/** The page opened at `query`, such as `{ progress: "waiting" }`. */
function at(query: Record<string, string>) {
  return { parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/applications", query } } } };
}

/**
 * A phone's list: the sort and filter menus on one row or wrapped, each a 44 px touch target; no
 * column headers; and each row's strip with its count inside the card.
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

/** All: Active applications and Offers, the filter's counts, and a line pointing to Closed. */
const all: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Applications" })).toBeVisible();
    await expect(canvas.getByRole("region", { name: "All applications" })).toBeVisible();
    await expect(canvas.getByText("2 Closed applications aren’t shown. Pick Closed to see them.")).toBeVisible();
    await expect(canvas.queryByRole("switch", { name: "Show closed" })).not.toBeInTheDocument();
  },
};
export const AllDesktop: Story = {
  ...all,
  ...DESKTOP,
  play: async (context) => {
    await all.play!(context);
    const filter = context.canvas.getByRole("radiogroup", { name: "Progress" });
    await expect(within(filter).getByRole("radio", { name: /^All \d+$/ })).toBeChecked();
    // The header's pill marks the page; on a phone the header's menu does.
    await expect(context.canvas.getByRole("link", { name: "Applications" })).toHaveAttribute("aria-current", "page");
    await expectShellAddOnly(context.canvasElement);
  },
};
export const AllMobile: Story = {
  ...all,
  ...MOBILE,
  play: async (context) => {
    await all.play!(context);
    await expectPhoneList(context.canvasElement);
    await expectShellAddOnly(context.canvasElement);
  },
};
export const AllNarrow: Story = {
  ...all,
  ...NARROW,
  play: async (context) => {
    await all.play!(context);
    const doc = context.canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
    await expectPhoneList(context.canvasElement);
    await expectShellAddOnly(context.canvasElement);
  },
};

/** Filtered to Waiting: the announced count, Clear filter, and the card named for it. */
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

/** Filtered to Applied: applications with no interviews yet, in a neutral pill. */
const applied: Story = {
  ...at({ progress: "applied" }),
  play: async ({ canvas }) => {
    const card = within(canvas.getByRole("region", { name: "Applied applications" }));
    await expect(card.getAllByRole("link", { name: /^Open Quillon Learning/ })[0]).toBeInTheDocument();
    const pill = card.getAllByText("Applied · 5 days").find((label) => label.checkVisibility())!;
    await expect(pill).not.toHaveClass("text-fg-warning");
    // The pill stays on one line, beside its row's progress marks.
    await expect(pill.getBoundingClientRect().height).toBeLessThan(24);
  },
};
export const AppliedDesktop: Story = { ...applied, ...DESKTOP };
export const AppliedMobile: Story = {
  ...applied,
  ...MOBILE,
  play: async (context) => {
    await applied.play!(context);
    await expect(context.canvas.getByRole("button", { name: "Filter: Applied" })).toBeVisible();
    const doc = context.canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
export const AppliedNarrow: Story = { ...AppliedMobile, ...NARROW };

/**
 * A Ghosted application beside the Applied one: the filter offers Ghosted after Applied,
 * Applied leaves it out, and the summary line counts it and links to Reports.
 */
const withGhosted: Story = {
  args: { applications: ghostedApplications },
  play: async ({ canvas }) => {
    const summary = summaryLine(canvas);
    await waitFor(() => expect(summary).toHaveTextContent(/^6 Active · 1 ghosted · 1 Offer · 2 Closed · Reports$/));
    await expect(within(summary).getByRole("link", { name: "Reports" })).toHaveAttribute("href", "/reports");
    const card = within(canvas.getByRole("region", { name: "All applications" }));
    await expect(card.getAllByText("Ghosted · 34 days").find((label) => label.checkVisibility())).toBeVisible();
    await expect(card.getAllByText("Applied · 5 days").find((label) => label.checkVisibility())).toBeVisible();
  },
};
export const WithGhostedDesktop: Story = {
  ...withGhosted,
  ...DESKTOP,
  play: async (context) => {
    await withGhosted.play!(context);
    const filter = within(context.canvas.getByRole("radiogroup", { name: "Progress" }));
    const names = filter.getAllByRole("radio").map((radio) => radio.textContent);
    await expect(names.slice(names.indexOf("Applied 1"))).toEqual(["Applied 1", "Ghosted 1", "Offer 1", "Closed 2"]);
  },
};
export const WithGhostedMobile: Story = {
  ...withGhosted,
  ...MOBILE,
  play: async (context) => {
    await withGhosted.play!(context);
    const doc = context.canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
export const WithGhostedNarrow: Story = { ...WithGhostedMobile, ...NARROW };

/** Filtered to Ghosted, as Reports' Show all links: each with Close as No response. */
const ghosted: Story = {
  ...at({ progress: "ghosted" }),
  args: { applications: ghostedApplications },
  play: async ({ canvas }) => {
    const card = within(await canvas.findByRole("region", { name: "Ghosted applications" }));
    await expect(card.getAllByRole("link", { name: /^Open Kestrel Freight/ })[0]).toBeInTheDocument();
    await expect(card.queryAllByRole("link", { name: /^Open Quillon Learning/ })).toHaveLength(0);
    const close = card.getAllByRole("button", { name: "Close as No response, Kestrel Freight" }).find((b) => b.checkVisibility());
    await expect(close).toBeVisible();
  },
};
export const GhostedDesktop: Story = { ...ghosted, ...DESKTOP };
export const GhostedMobile: Story = { ...ghosted, ...MOBILE };
export const GhostedNarrow: Story = { ...ghosted, ...NARROW };

export const FewHeardBackDesktop: Story = {
  ...DESKTOP,
  args: { applications: fewHeardBack },
  play: async ({ canvas }) => {
    await waitFor(() => expect(summaryLine(canvas)).toHaveTextContent(/^3 Active · 1 ghosted · Reports$/));
  },
};

/** Just after adding Quillon Learning: All, with its row marked. */
const justAdded: Story = {
  ...at({ added: "quillon" }),
  play: async ({ canvasElement, canvas }) => {
    await expect(canvas.getByRole("region", { name: "All applications" })).toBeVisible();
    await expect(canvasElement.querySelector('tr[data-application-id="quillon"]')).toHaveClass("bg-brand-softer");
  },
};
export const JustAddedDesktop: Story = { ...justAdded, ...DESKTOP };
export const JustAddedMobile: Story = { ...justAdded, ...MOBILE };

/** Filtered to Closed: only the Closed applications, and no line pointing to them. */
const closed: Story = {
  ...at({ progress: "closed" }),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: /^Open Brightwater Data\b/ })).toBeVisible();
    await expect(canvas.getAllByText("Showing 2 Closed").some((status) => status.checkVisibility())).toBe(true);
    await expect(canvas.queryByText(/aren’t shown/)).not.toBeInTheDocument();
  },
};
export const ClosedDesktop: Story = { ...closed, ...DESKTOP };
export const ClosedMobile: Story = { ...closed, ...MOBILE };

export const DateTbdDesktop: Story = {
  ...DESKTOP,
  args: { applications: unscheduledApplications },
  play: async ({ canvas }) => {
    const filter = canvas.getByRole("radiogroup", { name: "Progress" });
    const names = within(filter)
      .getAllByRole("radio")
      .map((item) => item.textContent?.replace(/ \d+$/, ""));
    await expect(names).toEqual(["All", "Interview scheduled", "Next round · date TBD", "Waiting", "Offer", "Closed"]);
  },
};

/** No applications at all: Bigfoot and Add your first application, main's one brand button. */
const none: Story = {
  args: { applications: [] },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("heading", { name: "Your search starts here" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Add your first application" })).toBeVisible();
    await expectShellAddOnly(canvasElement, { empty: true });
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

export const NoPostingsCard: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "All applications" })).toBeVisible();
    await expect(canvas.queryByRole("region", { name: /^Postings/ })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: /^Mark applied/ })).not.toBeInTheDocument();
  },
};
