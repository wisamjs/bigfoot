import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { applications, ratedApplications } from "@/test/pages";
import { ReportsView } from "@/features/reports/reports-view/reports-view";

// The period comes from the URL (`?period=30d`), as a story's `query` sets it. Today is fixed
// (src/test/pages.ts): eight applications were sent in the last 90 days, five in the last 30, and
// three earlier ones ended after a System design round, so every category is rated.

const meta = {
  component: ReportsView,
  args: { applications: ratedApplications },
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
    // Heard back leaves out the application too new to count; Interviews ahead looks two weeks on.
    await expect(totals(canvasElement).getByText("7 of 7 · 1 too new to count")).toBeVisible();
    await expect(totals(canvasElement).getByText("Interviews ahead").nextElementSibling).toHaveTextContent(/^4$/);
    await expect(totals(canvasElement).getByText("In the next 14 days")).toBeVisible();
    await expect(canvas.queryByText("Interviews completed")).not.toBeInTheDocument();
    // All time, round by round, whatever the period, the weakest step in the warning colour.
    const funnel = within(canvas.getByRole("list", { name: "How far your applications get" })).getAllByRole("listitem");
    await expect(funnel.map((bar) => bar.textContent)).toEqual([
      "Applied11",
      "Heard back10 · 91%",
      "Round 19 · 90%",
      "Round 26 · 67%",
      "Round 3+Round 3 or later4 · 67%",
      "Offer1 · 25%",
    ]);
    await expect(funnel.map((bar) => bar.querySelector(".bg-fg-warning") !== null)).toEqual([false, false, false, false, false, true]);
    await expect(
      canvas.getByText(
        "Getting an Offer is your biggest step. Late on, all 3 Position filled came after round 3: ask about their timeline in round 2.",
      ),
    ).toBeVisible();
    // Each category's pass rate, highest first, the lowest in the warning colour with its latest takeaway.
    const rates = within(canvas.getByRole("list", { name: "How often you pass each kind of interview" })).getAllByRole("listitem");
    await expect(rates.map((row) => row.textContent)).toEqual(["Recruiter6 of 6", "Hiring manager4 of 4", "System design1 of 4"]);
    await expect(rates[2].querySelector(".bg-fg-warning")).not.toBeNull();
    await expect(
      canvas.getByText(
        "System design is where you most often stop. Your latest takeaway for it: “Start from the read path.” Project deep-dive and People management: too few to tell yet.",
      ),
    ).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: "Interviews completed, by category" })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("heading", { name: "From applying to Offer" })).not.toBeInTheDocument();
  },
};

export const NinetyDaysNarrow: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The shorter round label on a phone, and each category's badge and its record on one line.
    const funnel = within(canvas.getByRole("list", { name: "How far your applications get" }));
    await expect(funnel.getByText("Round 3+")).toBeVisible();
    await expect(funnel.queryByText("Round 3 or later")).not.toBeVisible();
    const rows = within(canvas.getByRole("list", { name: "How often you pass each kind of interview" })).getAllByRole("listitem");
    const heights = rows.flatMap((row) => [row.children[0], row.children[2]].map((cell) => cell.getBoundingClientRect().height));
    await expect(heights.every((height) => height < 32)).toBe(true);
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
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
    // Each week's three numbers, each step's share, and each category's record.
    const weeks = canvas.getByRole("table", { name: "Applications sent each week, and how many heard back" });
    await expect(within(weeks).getByRole("row", { name: "Week of Nov 9 1 0 0 1" })).toBeInTheDocument();
    const funnel = canvas.getByRole("table", { name: "How far your applications get" });
    await expect(within(funnel).getByRole("row", { name: "Offer 1 · 25%" })).toBeInTheDocument();
    const rates = canvas.getByRole("table", { name: "How often you pass each kind of interview" });
    await expect(within(rates).getByRole("row", { name: "System design 1 of 4" })).toBeInTheDocument();
  },
};

export const TooFewToRate: Story = {
  // Every application still Active, so only an interview with a later one is known to be passed.
  args: {
    applications: applications.map((app) => ({
      ...app,
      status: "active",
      outcome: null,
      cause: null,
      closed_on: null,
      interviews: app.interviews.slice(-1),
    })),
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("list", { name: "How often you pass each kind of interview" })).not.toBeInTheDocument();
    const card = within(canvas.getByRole("region", { name: "How often you pass each kind of interview" }));
    await expect(card.getByText(/: too few to tell yet\.$/)).toBeVisible();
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
