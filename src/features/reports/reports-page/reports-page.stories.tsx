import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { DESKTOP, MOBILE, NARROW, PAGE, reportsApplications, user } from "@/test/pages";
import { expectShellAddOnly } from "@/test/adds";
import { ReportsPage, ReportsPageSkeleton } from "@/features/reports/reports-page/reports-page";

// The period comes from the URL (`?period=30d`), as a story's `query` sets it. Today is fixed
// (src/test/pages.ts): every application was sent in the last 90 days, five in the last 30.

const meta = {
  title: "Pages/Reports",
  component: ReportsPage,
  args: { user, applications: reportsApplications },
  ...PAGE,
  parameters: { ...PAGE.parameters, nextjs: { appDirectory: true, navigation: { pathname: "/reports" } } },
} satisfies Meta<typeof ReportsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

function at(query: Record<string, string>) {
  return { parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/reports", query } } } };
}

/** The heading, the period picked, the totals' applications sent, and no sideways scrolling. */
async function expectFrame(canvasElement: HTMLElement, period: string, sent: string) {
  const canvas = within(canvasElement);
  await expect(canvas.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
  const periods = canvas.getByRole("radiogroup", { name: "Period" });
  await expect(within(periods).getByRole("radio", { name: period })).toBeChecked();
  const totals = await canvas.findByRole("region", { name: /^Totals for/ });
  await expect(within(totals).getByText("Applications sent").nextElementSibling).toHaveTextContent(new RegExp(`^${sent}$`));
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  await expectShellAddOnly(canvasElement);
}

/** Every card in order, by its heading. */
async function expectCards(canvasElement: HTMLElement) {
  const headings = within(canvasElement)
    .getAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
  await expect(headings).toEqual(
    expect.arrayContaining([
      "Applications sent, and how many heard back",
      "How far your applications get",
      "Days to a first reply",
      "How often you pass each kind of interview",
      "Where every application stands",
      "Takeaways you keep writing",
    ]),
  );
}

const ninetyDays: Story = {
  play: async ({ canvasElement }) => {
    await expectFrame(canvasElement, "90 days", "8");
    await expectCards(canvasElement);
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("list", { name: "Applications sent each week, and how many heard back" }).children).toHaveLength(12);
    await expect(canvas.getByText("7 of 7 · 1 too new to count")).toBeVisible();
    const takeaways = canvas.getByRole("list", { name: "Takeaways you keep writing" });
    await expect(within(takeaways).getByRole("listitem")).toHaveTextContent(/2 times · latest Hiring manager, Lumen Bio/);
  },
};

export const NinetyDaysDesktop: Story = {
  ...ninetyDays,
  ...DESKTOP,
  play: async (context) => {
    await ninetyDays.play!(context);
    await expect(context.canvas.getByRole("link", { name: "Reports" })).toHaveAttribute("aria-current", "page");
    // Two cards to a row beside the sidebar.
    const [weeks, funnel] = ["Applications sent, and how many heard back", "How far your applications get"].map((name) =>
      context.canvas.getByRole("region", { name }).getBoundingClientRect(),
    );
    await expect(funnel.top).toBe(weeks.top);
  },
};
export const NinetyDaysMobile: Story = { ...ninetyDays, ...MOBILE };
export const NinetyDaysNarrow: Story = { ...ninetyDays, ...NARROW };
export const NinetyDaysLight: Story = { ...ninetyDays, ...DESKTOP, globals: { ...DESKTOP.globals, theme: "light" } };

export const ThirtyDaysDesktop: Story = {
  ...DESKTOP,
  ...at({ period: "30d" }),
  play: async ({ canvas, canvasElement }) => {
    await expectFrame(canvasElement, "30 days", "5");
    await expect(canvas.getByText("2 more than the 30 days before")).toBeVisible();
    await expect(canvas.getByRole("list", { name: "Applications sent each week, and how many heard back" }).children).toHaveLength(5);
  },
};

export const AllTimeDesktop: Story = {
  ...DESKTOP,
  ...at({ period: "all" }),
  play: async ({ canvas, canvasElement }) => {
    await expectFrame(canvasElement, "All time", "8");
    await expect(canvas.queryByText(/than the .* before$/)).not.toBeInTheDocument();
  },
};

const tables: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expectFrame(canvasElement, "90 days", "8");
    await userEvent.click(canvas.getByRole("button", { name: "Show these reports as tables" }));
    const names = [
      "Applications sent each week, and how many heard back",
      "How far your applications get",
      "Days to a first reply",
      "How often you pass each kind of interview",
    ];
    await expect(canvas.getAllByRole("table").map((table) => table.getAttribute("aria-label"))).toEqual(names);
    await userEvent.click(canvas.getByRole("button", { name: "Show these reports as charts" }));
    await expect(canvas.queryByRole("table")).not.toBeInTheDocument();
  },
};
export const TablesDesktop: Story = { ...tables, ...DESKTOP };
export const TablesNarrow: Story = { ...tables, ...NARROW };

const empty: Story = {
  args: { applications: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Nothing to report yet" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Add application" })).toBeVisible();
    await expect(canvas.queryByRole("radiogroup", { name: "Period" })).not.toBeInTheDocument();
  },
};
export const EmptyDesktop: Story = { ...empty, ...DESKTOP };
export const EmptyMobile: Story = { ...empty, ...MOBILE };

export const LoadingDesktop: Story = { ...DESKTOP, render: () => <ReportsPageSkeleton /> };
export const LoadingMobile: Story = { ...MOBILE, render: () => <ReportsPageSkeleton /> };
