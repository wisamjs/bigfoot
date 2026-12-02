import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { applications, cobalt, DESKTOP, fernway, lumen, MOBILE, NARROW } from "@/test/pages";
import { ApplicationsCard, FilteredApplications } from "@/features/applications/filtered-applications/filtered-applications";

// The applications page's card: the progress filter, the sort, and the list, at the stories' fixed
// today. The filter and sort come from the URL (`?progress=waiting`), as a story's `query` sets them.

const meta = {
  component: FilteredApplications,
  args: { applications },
  ...DESKTOP,
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/applications" } } },
} satisfies Meta<typeof FilteredApplications>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Opened at `query`, such as `{ progress: "waiting" }`. */
function at(query: Record<string, string>) {
  return { parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/applications", query } } } };
}

const filter = (canvasElement: HTMLElement) => within(within(canvasElement).getByRole("radiogroup", { name: "Progress" }));

export const All: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("region", { name: "All applications" })).toBeVisible();
    await expect(filter(canvasElement).getByRole("radio", { name: /^All \d+$/ })).toBeChecked();
    await expect(canvas.getByText("2 Closed applications aren’t shown. Pick Closed to see them.")).toBeVisible();
  },
};
export const AllPhone: Story = {
  ...MOBILE,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Sort: Progress" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Filter: All" })).toBeVisible();
    await expect(canvas.queryByRole("columnheader")).not.toBeInTheDocument();
  },
};
export const AllNarrow: Story = { ...AllPhone, ...NARROW };

export const Waiting: Story = {
  ...at({ progress: "waiting" }),
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("region", { name: "Waiting applications" })).toBeVisible();
    await expect(filter(canvasElement).getByRole("radio", { name: /^Waiting \d+$/ })).toBeChecked();
    await expect(canvas.getAllByText(/^Showing \d+ of \d+$/)[0]).toBeVisible();
    await expect(canvas.getAllByRole("button", { name: "Clear filter" })[0]).toBeVisible();
  },
};
export const WaitingPhone: Story = {
  ...Waiting,
  ...MOBILE,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Filter: Waiting" })).toBeVisible();
    await expect(canvas.getAllByRole("button", { name: "Clear filter" }).filter((b) => b.checkVisibility())).toHaveLength(1);
  },
};

export const Closed: Story = {
  ...at({ progress: "closed" }),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "Closed applications" })).toBeVisible();
    await expect(canvas.getAllByText("Showing 2 Closed")[0]).toBeVisible();
    await expect(canvas.queryByText(/aren’t shown/)).not.toBeInTheDocument();
  },
};

export const SortedByLocation: Story = {
  ...at({ sort: "location" }),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("columnheader", { name: /Location/ })).toHaveAttribute("aria-sort");
  },
};
export const SortedByLocationPhone: Story = {
  ...SortedByLocation,
  ...MOBILE,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Sort: Location" })).toBeVisible();
  },
};

export const NothingMatchesTheFilter: Story = {
  // Only a stale link can pick a value with no applications.
  ...at({ progress: "offer" }),
  args: { applications: [lumen, fernway] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "No Offer applications right now" })).toBeVisible();
    // The empty state's own Clear filter, and the toolbar's, which only one width shows.
    await expect(canvas.getAllByRole("button", { name: "Clear filter" }).filter((b) => b.checkVisibility()).length).toBeGreaterThan(0);
  },
};
export const NothingMatchesTheFilterPhone: Story = { ...NothingMatchesTheFilter, ...MOBILE };

export const JustAdded: Story = {
  ...at({ added: "cobalt" }),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: /^Open Cobalt Genomics/ })).toBeVisible();
  },
};

export const OneApplication: Story = {
  args: { applications: [cobalt] },
  ...MOBILE,
  play: async ({ canvas }) => {
    // Nothing to sort with one row.
    await expect(canvas.queryByRole("button", { name: /^Sort:/ })).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Filter: All" })).toBeVisible();
  },
};

export const NoApplications: Story = {
  args: { applications: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "Applications" })).toBeVisible();
    await expect(canvas.getByRole("heading", { level: 2, name: "Your search starts here" })).toBeVisible();
  },
};
export const NoApplicationsPhone: Story = { ...NoApplications, ...MOBILE };

export const Card: Story = {
  render: () => (
    <ApplicationsCard label="Postings">
      <p className="m-0 p-4">Anything the card holds.</p>
    </ApplicationsCard>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "Postings" })).toBeVisible();
  },
};
