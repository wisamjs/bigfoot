import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { applications, DESKTOP, improveApplications, MOBILE, NARROW, PAGE, postings, ratedApplications, user } from "@/test/pages";
import { expectShellAddOnly } from "@/test/adds";
import { ReportsPage, ReportsPageSkeleton } from "@/features/reports/reports-page/reports-page";

/** The 375 px phone every UI change is checked at (.storybook/preview.tsx). */
const PHONE = { globals: { viewport: { value: "phone", isRotated: false } } } satisfies StoryObj;

// The tab and the period come from the URL (`?tab=progress&period=30d`), as a story's `query` sets
// them. Today is fixed (src/test/pages.ts): every application was sent in the last 90 days, five in
// the last 30.

const meta = {
  title: "Pages/Reports",
  component: ReportsPage,
  args: { user, applications, postings },
  ...PAGE,
  parameters: { ...PAGE.parameters, nextjs: { appDirectory: true, navigation: { pathname: "/reports" } } },
} satisfies Meta<typeof ReportsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

function at(query: Record<string, string>) {
  return { parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/reports", query } } } };
}

/** The heading, the tab picked and its line, and no sideways scrolling. */
async function expectFrame(canvasElement: HTMLElement, tab: RegExp | string, lead: string) {
  const canvas = within(canvasElement);
  await expect(canvas.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
  await expect(canvas.getByText(lead)).toBeVisible();
  await expect(await canvas.findByRole("tab", { name: tab })).toHaveAttribute("aria-selected", "true");
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  await expectShellAddOnly(canvasElement);
}

/** At a phone's width, the three tabs share it, each at least 44 px tall. */
async function expectPhoneTabs(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const list = canvas.getByRole("tablist", { name: "Reports" }).getBoundingClientRect();
  const tabs = canvas.getAllByRole("tab").map((tab) => tab.getBoundingClientRect());
  await expect(tabs.every((tab) => tab.height >= 44)).toBe(true);
  await expect(tabs[0].left).toBeCloseTo(list.left, 0);
  await expect(tabs[2].right).toBeCloseTo(list.right, 0);
}

const now: Story = {
  play: async ({ canvasElement }) => {
    await expectFrame(canvasElement, /^Now\s*\d+ need a nudge$/, "What to do this week.");
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole("region", { name: "Past your usual wait" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Show these reports as tables" })).toBeVisible();
  },
};

export const NowDesktop: Story = {
  ...now,
  ...DESKTOP,
  play: async (context) => {
    await now.play!(context);
    await expect(context.canvas.getByRole("link", { name: "Reports" })).toHaveAttribute("aria-current", "page");
  },
};
export const NowPhone: Story = {
  ...now,
  ...PHONE,
  play: async (context) => {
    await now.play!(context);
    await expectPhoneTabs(context.canvasElement);
  },
};
export const NowNarrow: Story = { ...NowPhone, ...NARROW };
export const NowDark: Story = { ...now, ...DESKTOP, globals: { ...DESKTOP.globals, theme: "dark" } };
export const NowPhoneDark: Story = { ...NowPhone, globals: { ...PHONE.globals, theme: "dark" } };

const progress: Story = {
  ...at({ tab: "progress" }),
  play: async ({ canvasElement }) => {
    await expectFrame(canvasElement, "Progress", "How your search is going.");
    const canvas = within(canvasElement);
    const activity = await canvas.findByRole("region", { name: "Your activity" });
    await expect(within(activity).getByText("Applications sent").nextElementSibling).toHaveTextContent(/^8$/);
    await expect(within(activity).getByRole("combobox", { name: "Showing" })).toBeVisible();
    await expect(canvas.queryByRole("radiogroup")).not.toBeInTheDocument();
    const headings = within(canvas.getByRole("tabpanel", { name: "Progress" }))
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    await expect(headings).toEqual([
      "Your activity",
      "Applications sent, and how many heard back",
      "How far your applications get",
      "How often you pass each kind of interview",
    ]);
    await expect(canvas.getByRole("list", { name: "Applications sent each week, and how many heard back" }).children).toHaveLength(12);
    await expect(canvas.getByText("7 of 7 · 1 too new to count")).toBeVisible();
  },
};

export const ProgressDesktop: Story = {
  ...progress,
  ...DESKTOP,
  play: async (context) => {
    await progress.play!(context);
    // The last two cards two to a row beside the sidebar.
    const [funnel, rates] = ["How far your applications get", "How often you pass each kind of interview"].map((name) =>
      context.canvas.getByRole("region", { name }).getBoundingClientRect(),
    );
    await expect(rates.top).toBe(funnel.top);
  },
};
export const ProgressPhone: Story = {
  ...progress,
  ...PHONE,
  play: async (context) => {
    await progress.play!(context);
    await expectPhoneTabs(context.canvasElement);
    // The Select beside the title, with the period's shorter name.
    const activity = within(context.canvas.getByRole("region", { name: "Your activity" }));
    const title = activity.getByRole("heading", { name: "Your activity" }).getBoundingClientRect();
    const select = activity.getByRole("combobox", { name: "Showing" });
    await expect(select.getBoundingClientRect().top).toBeLessThan(title.bottom);
    await expect(within(select).getByText("90 days")).toBeVisible();
  },
};
export const ProgressNarrow: Story = { ...ProgressPhone, ...NARROW };
export const ProgressDark: Story = { ...progress, ...DESKTOP, globals: { ...DESKTOP.globals, theme: "dark" } };
export const ProgressPhoneDark: Story = { ...ProgressPhone, globals: { ...PHONE.globals, theme: "dark" } };

export const ThirtyDaysDesktop: Story = {
  ...DESKTOP,
  ...at({ tab: "progress", period: "30d" }),
  play: async ({ canvas, canvasElement }) => {
    await expectFrame(canvasElement, "Progress", "How your search is going.");
    await expect(canvas.getByRole("combobox", { name: "Showing" })).toHaveTextContent("Last 30 days");
    await expect(canvas.getByText("2 more than the 30 days before")).toBeVisible();
    await expect(canvas.getByRole("list", { name: "Applications sent each week, and how many heard back" }).children).toHaveLength(5);
  },
};

export const AllTimeDesktop: Story = {
  ...DESKTOP,
  ...at({ tab: "progress", period: "all" }),
  play: async ({ canvas, canvasElement }) => {
    await expectFrame(canvasElement, "Progress", "How your search is going.");
    await expect(canvas.getByRole("combobox", { name: "Showing" })).toHaveTextContent("All time");
    await expect(canvas.queryByText(/than the .* before$/)).not.toBeInTheDocument();
  },
};

/**
 * With earlier processes whose rounds asked the same questions: the top 3 of 7, each question with
 * its category badges under it, then what's helping and which roles reply.
 */
const improve: Story = {
  ...at({ tab: "improve" }),
  args: { applications: improveApplications },
  play: async ({ canvas, canvasElement }) => {
    await expectFrame(canvasElement, "Improve", "What’s working, and where to aim.");
    const questions = within(await canvas.findByRole("list", { name: "Questions you keep getting" })).getAllByRole("listitem");
    await expect(questions).toHaveLength(3);
    await expect(questions[0]).toHaveTextContent(/^Design a rate limiterSystem design3 times · 3 companies$/);
    const badgesUnder = questions.map((row) => {
      const [text, badges] = [row.firstElementChild!.firstElementChild!, row.firstElementChild!.lastElementChild!];
      return badges.getBoundingClientRect().top >= text.getBoundingClientRect().bottom;
    });
    await expect(badgesUnder).toEqual([true, true, true]);
    await expect(canvas.getByRole("button", { name: "See all 7 questions" })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "What’s helping" })).toBeVisible();
    await expect(canvas.getByText("Staff roles reply a third as often as Senior")).toBeVisible();
    // Each sentence above its bars, and nothing wider than the page.
    const sentence = canvas.getByText("Staff roles reply a third as often as Senior").getBoundingClientRect();
    const bars = canvas.getByRole("list", { name: "Staff roles reply a third as often as Senior" }).getBoundingClientRect();
    await expect(bars.top).toBeGreaterThanOrEqual(sentence.bottom);
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
export const ImproveDesktop: Story = { ...improve, ...DESKTOP };
export const ImprovePhone: Story = {
  ...improve,
  ...PHONE,
  play: async (context) => {
    await improve.play!(context);
    await expectPhoneTabs(context.canvasElement);
  },
};
export const ImproveNarrow: Story = { ...ImprovePhone, ...NARROW };
export const ImproveDark: Story = { ...improve, ...DESKTOP, globals: { ...DESKTOP.globals, theme: "dark" } };
export const ImprovePhoneDark: Story = { ...ImprovePhone, globals: { ...PHONE.globals, theme: "dark" } };

/** From an interview page's All System design questions: the card filtered to System design, and Show all clears it. */
const improveFiltered: Story = {
  ...at({ tab: "improve", category: "system_design" }),
  args: { applications: ratedApplications },
  play: async ({ canvas, canvasElement }) => {
    await expectFrame(canvasElement, "Improve", "What’s working, and where to aim.");
    await expect(await canvas.findByText(/^Showing System design questions ·/)).toBeVisible();
    const questions = within(canvas.getByRole("list", { name: "Questions you keep getting" })).getAllByRole("listitem");
    await expect(questions.map((row) => row.firstElementChild!.firstElementChild!.textContent)).toEqual([
      "Design a rate limiter",
      "How would you shard this table?",
    ]);
  },
};
export const ImproveFilteredDesktop: Story = { ...improveFiltered, ...DESKTOP };
export const ImproveFilteredPhone: Story = { ...improveFiltered, ...PHONE };
export const ImproveFilteredNarrow: Story = { ...improveFiltered, ...NARROW };

const tables: Story = {
  ...at({ tab: "progress" }),
  play: async ({ canvas, canvasElement }) => {
    await expectFrame(canvasElement, "Progress", "How your search is going.");
    await userEvent.click(await canvas.findByRole("button", { name: "Show these reports as tables" }));
    const names = [
      "Applications sent each week, and how many heard back",
      "How far your applications get",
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
    await expect(canvas.queryByRole("tablist")).not.toBeInTheDocument();
  },
};
export const EmptyDesktop: Story = { ...empty, ...DESKTOP };
export const EmptyMobile: Story = { ...empty, ...MOBILE };

export const LoadingDesktop: Story = { ...DESKTOP, render: () => <ReportsPageSkeleton /> };
export const LoadingMobile: Story = { ...MOBILE, render: () => <ReportsPageSkeleton /> };
export const EmptyDark: Story = { ...empty, ...DESKTOP, globals: { ...DESKTOP.globals, theme: "dark" } };
export const LoadingDark: Story = { ...DESKTOP, globals: { ...DESKTOP.globals, theme: "dark" }, render: () => <ReportsPageSkeleton /> };
