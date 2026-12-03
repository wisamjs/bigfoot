import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { applications, improveApplications, ratedApplications } from "@/test/pages";
import { ReportsView } from "@/features/reports/reports-view/reports-view";

// The tab and period come from the URL, as a story's `query` sets them. Today is fixed
// (src/test/pages.ts): eight applications sent in the last 90 days, five in the last 30, and three
// earlier ones ended after a System design round, so every category is rated.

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

const progress = (query: Record<string, string> = {}) => at({ tab: "progress", ...query });

const totals = (canvas: HTMLElement) => within(within(canvas).getByRole("region", { name: "Your activity" }));
const period = (canvas: HTMLElement) => within(canvas).getByRole("combobox", { name: "Showing" });

export const Now: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("tab", { name: /^Now/ })).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByRole("tabpanel", { name: /^Now/ })).toBeVisible();
    await expect(canvas.queryByRole("combobox", { name: "Showing" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Show these reports as tables" })).toBeVisible();
  },
};

export const NothingNeedsYou: Story = {
  // Every application Closed, so none is past the usual wait.
  args: {
    applications: ratedApplications.map((app) => ({ ...app, status: "closed", is_waiting: false, outcome: "no_offer", cause: "rejected" })),
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "Nothing needs you this week" })).toBeVisible();
    await expect(canvas.getByRole("tab", { name: "Now" })).toBeVisible();
  },
};

export const NinetyDays: Story = {
  ...progress(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(period(canvasElement)).toHaveTextContent("Last 90 days");
    await expect(totals(canvasElement).getAllByRole("definition")[0]).toHaveTextContent("8");
    await expect(canvas.getByText(/than the 90 days before$/)).toBeVisible();
    await expect(canvas.getByText(/^Last 90 days · 12 weeks · \d+ in all$/)).toBeVisible();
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
  ...progress(),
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
    // The period's shorter name beside the title, and the tabs sharing the width.
    await expect(within(period(canvasElement)).getByText("90 days")).toBeVisible();
    await expect(within(period(canvasElement)).getByText("Last 90 days")).not.toBeVisible();
    const title = canvas.getByRole("heading", { name: "Your activity" }).getBoundingClientRect();
    await expect(period(canvasElement).getBoundingClientRect().top).toBeLessThan(title.bottom);
    const tabs = canvas.getAllByRole("tab").map((tab) => tab.getBoundingClientRect());
    await expect(tabs.every((tab) => tab.height >= 44)).toBe(true);
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const ThirtyDays: Story = {
  ...progress({ period: "30d" }),
  play: async ({ canvasElement }) => {
    await expect(period(canvasElement)).toHaveTextContent("Last 30 days");
    await expect(within(canvasElement).getByText(/^Last 30 days · 5 weeks · \d+ in all$/)).toBeVisible();
    await expect(totals(canvasElement).getAllByRole("definition")[0]).toHaveTextContent("5");
  },
};

export const AllTime: Story = {
  ...progress({ period: "all" }),
  play: async ({ canvasElement }) => {
    await expect(period(canvasElement)).toHaveTextContent("All time");
    await expect(within(canvasElement).queryByText(/than the .* before$/)).not.toBeInTheDocument();
  },
};

export const Tables: Story = {
  ...progress(),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show these reports as tables" }));
    await expect(canvas.getAllByRole("table")).toHaveLength(3);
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
  ...progress(),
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

export const Improve: Story = {
  ...at({ tab: "improve" }),
  args: { applications: improveApplications },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("tab", { name: "Improve" })).toHaveAttribute("aria-selected", "true");
    const questions = canvas.getByRole("region", { name: "Questions you keep getting" });
    await expect(within(questions).getAllByRole("listitem")).toHaveLength(3);
    await expect(canvas.queryByRole("heading", { name: "Takeaways you keep writing" })).not.toBeInTheDocument();
    // What's helping beside the questions, then Which roles reply's two biggest gaps across the width.
    const helping = within(canvas.getByRole("region", { name: "What’s helping" }));
    const prep = helping.getAllByRole("listitem").slice(0, 2);
    await expect(prep.map((row) => row.textContent)).toEqual(["With prep notes7 of 8", "Without12 of 20"]);
    await expect(helping.getByRole("list", { name: "Before and after your first takeaway" })).toHaveTextContent(
      /^CultureBefore: 0 of 2after: 2 of 3$/,
    );
    const roles = within(canvas.getByRole("region", { name: "Which roles reply" }));
    await expect(roles.getAllByText(/ reply .* as often as /).map((sentence) => sentence.textContent)).toEqual([
      "Staff roles reply a third as often as Senior",
      "Roles on Ashby reply a third as often as other job boards",
    ]);
    await expect(roles.getByRole("button", { name: "Show all groups" })).toBeVisible();
  },
};

export const ImproveAllGroups: Story = {
  ...Improve,
  play: async ({ canvas }) => {
    const roles = within(canvas.getByRole("region", { name: "Which roles reply" }));
    await userEvent.click(roles.getByRole("button", { name: "Show all groups" }));
    const salary = within(roles.getByRole("list", { name: "Salary on the posting" })).getAllByRole("listitem");
    await expect(salary.map((row) => row.textContent)).toEqual(["Not listed8 of 8", "$160k–180k5 of 5", "$200k–220k3 of 7"]);
  },
};

export const ImproveTables: Story = {
  ...Improve,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show these reports as tables" }));
    await expect(canvas.getAllByRole("table").map((table) => table.getAttribute("aria-label"))).toEqual([
      "Pass rate with prep notes and without",
      "Before and after your first takeaway",
      "Staff roles reply a third as often as Senior",
      "Roles on Ashby reply a third as often as other job boards",
    ]);
    const takeaways = canvas.getByRole("table", { name: "Before and after your first takeaway" });
    await expect(within(takeaways).getByRole("row", { name: "Culture 0 of 2 2 of 3" })).toBeInTheDocument();
  },
};

export const ImproveNarrow: Story = {
  ...Improve,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    const button = canvas.getByRole("button", { name: "Show all groups" }).getBoundingClientRect();
    const card = canvas.getByRole("region", { name: "Which roles reply" }).getBoundingClientRect();
    // Full width inside the card's padding.
    await expect(button.width).toBeGreaterThan(card.width - 50);
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const ImproveDark: Story = { ...Improve, globals: { theme: "dark" } };

export const ImproveFiltered: Story = {
  ...at({ tab: "improve", category: "hiring_manager" }),
  play: async ({ canvas }) => {
    const questions = canvas.getByRole("region", { name: "Questions you keep getting" });
    await expect(within(questions).getByText(/^Showing Hiring manager questions ·/)).toBeVisible();
    await expect(within(questions).getAllByRole("listitem")).toHaveLength(3);
  },
};

export const NothingRepeats: Story = {
  ...at({ tab: "improve" }),
  args: { applications },
  play: async ({ canvas }) => {
    // Too few known interviews to compare, so no What's helping, and no gap in which roles reply.
    await expect(canvas.queryByRole("heading", { name: "What’s helping" })).not.toBeInTheDocument();
    await expect(within(canvas.getByRole("region", { name: "Which roles reply" })).getByText("No big differences yet.")).toBeVisible();
    const questions = canvas.getByRole("region", { name: "Questions you keep getting" });
    await expect(within(questions).getByText(/^Questions show here once an interviewer asks one you’ve heard before\./)).toBeVisible();
  },
};

export const NothingInThePeriod: Story = {
  ...progress({ period: "30d" }),
  args: { applications: applications.map((app) => ({ ...app, applied_on: "2026-01-05", interviews: [] })) },
  play: async ({ canvasElement }) => {
    await expect(totals(canvasElement).getAllByRole("definition")[0]).toHaveTextContent("0");
    await expect(within(canvasElement).getByText("No applications sent in these weeks.")).toBeVisible();
  },
};

export const ProgressDark: Story = { ...NinetyDays, globals: { theme: "dark" } };
export const NowDark: Story = { ...Now, globals: { theme: "dark" } };
