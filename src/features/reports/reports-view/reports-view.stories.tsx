import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { applications, reportsApplications } from "@/test/pages";
import { ReportsView } from "@/features/reports/reports-view/reports-view";

// The period comes from the URL (`?period=30d`), as a story's `query` sets it. Today is fixed
// (src/test/pages.ts): every application was sent in the last 90 days, five in the last 30.

const meta = {
  component: ReportsView,
  args: { applications: reportsApplications },
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/reports" } } },
  decorators: [(Story) => <div className="flex max-w-5xl flex-col gap-6">{Story()}</div>],
} satisfies Meta<typeof ReportsView>;

export default meta;
type Story = StoryObj<typeof meta>;

function at(query: Record<string, string>) {
  return { parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/reports", query } } } };
}

const totals = (canvas: HTMLElement) => within(within(canvas).getByRole("region", { name: /^Totals for/ }));

export const NinetyDays: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("radio", { name: "90 days" })).toBeChecked();
    await expect(totals(canvasElement).getAllByRole("definition")[0]).toHaveTextContent("8");
    await expect(canvas.getByText(/than the 90 days before$/)).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "Takeaways you keep writing" })).toBeVisible();
    // From applying, with no made-up postings step, and the same Offers as the totals.
    const funnel = within(canvas.getByRole("list", { name: "From applying to Offer" })).getAllByRole("listitem");
    await expect(funnel.map((bar) => bar.textContent?.replace(/\d+$/, ""))).toEqual(["Applied", "Heard back", "Interviewed", "Offer"]);
    const offers = totals(canvasElement).getByText(/^Offers?$/).nextElementSibling?.textContent;
    await expect(funnel.at(-1)).toHaveTextContent(new RegExp(`^Offer${offers}$`));
    await expect(canvas.getByText(new RegExp(`^${offers} in 8 of your applications reached an Offer\\.$`))).toBeVisible();
  },
};

export const ThirtyDays: Story = {
  ...at({ period: "30d" }),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("radio", { name: "30 days" })).toBeChecked();
    await expect(totals(canvasElement).getAllByRole("definition")[0]).toHaveTextContent("5");
  },
};

export const AllTime: Story = {
  ...at({ period: "all" }),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("radio", { name: "All time" })).toBeChecked();
    await expect(within(canvasElement).queryByText(/than the .* before$/)).not.toBeInTheDocument();
  },
};

export const Tables: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show these reports as tables" }));
    await expect(canvas.getAllByRole("table")).toHaveLength(4);
  },
};

export const NoRepeatedTakeaways: Story = {
  args: { applications },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("heading", { name: "Takeaways you keep writing" })).not.toBeInTheDocument();
  },
};

export const NothingInThePeriod: Story = {
  ...at({ period: "30d" }),
  args: { applications: applications.map((app) => ({ ...app, applied_on: "2026-01-05", interviews: [] })) },
  play: async ({ canvasElement }) => {
    await expect(totals(canvasElement).getAllByRole("definition")[0]).toHaveTextContent("0");
    await expect(within(canvasElement).getAllByText("No applications sent in this period.").length).toBeGreaterThan(0);
  },
};
