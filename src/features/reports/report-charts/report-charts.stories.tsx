import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { CategoryBadge } from "@/components/shared";
import { barCells, BarRows, ReportTable, WeekBars } from "@/features/reports/report-charts/report-charts";
import type { Week } from "@/lib/reports";

// Fixed weeks, Monday first, the last this week, as Reports draws them: sent, heard back, too new to tell.
const COUNTS = [
  [0, 0, 0],
  [1, 1, 0],
  [0, 0, 0],
  [1, 0, 0],
  [0, 0, 0],
  [1, 1, 0],
  [0, 0, 0],
  [0, 0, 0],
  [1, 0, 0],
  [1, 0, 1],
  [3, 1, 2],
  [0, 0, 0],
];
const weeks: Week[] = COUNTS.map(([count, heardBack, tooNew], i) => {
  const start = new Date(2026, 7, 31 + 7 * i);
  const current = i === COUNTS.length - 1;
  return {
    start,
    count,
    heardBack,
    tooNew,
    current,
    label: current ? "Now" : start.toLocaleDateString("en-CA", { month: "short", day: "numeric" }),
  };
});

const rows = [
  { key: "applied", label: "Applied", value: 48, text: "48" },
  { key: "heard", label: "Heard back", value: 19, text: "19 · 40%", fill: "warning" as const },
  { key: "round-1", label: "Round 1", value: 17, text: "17 · 89%" },
  { key: "offer", label: "Offer", value: 1, text: "1 · 20%" },
];

const meta = {
  component: BarRows,
  args: { rows, label: "How far your applications get" },
  decorators: [(Story) => <div className="max-w-xl rounded-card bg-card p-6">{Story()}</div>],
} satisfies Meta<typeof BarRows>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Bars: Story = {
  play: async ({ canvas }) => {
    const list = canvas.getByRole("list", { name: "How far your applications get" });
    const items = within(list).getAllByRole("listitem");
    await expect(items.map((item) => item.textContent)).toEqual(["Applied48", "Heard back19 · 40%", "Round 117 · 89%", "Offer1 · 20%"]);
    // The step to watch is in the warning colour, the rest in the brand's.
    await expect(items[1].querySelector(".bg-fg-warning")).not.toBeNull();
    await expect(items[0].querySelector(".bg-fg-warning")).toBeNull();
  },
};

export const Zeroes: Story = { args: { rows: rows.map((row) => ({ ...row, value: 0, text: "0", fill: "brand" as const })) } };

export const Badges: Story = {
  args: {
    label: "How often you pass each kind of interview",
    rows: [
      { key: "recruiter", label: <CategoryBadge category="recruiter" />, value: 82, text: "9 of 11" },
      { key: "deep-dive", label: <CategoryBadge category="project_deep_dive" />, value: 67, text: "2 of 3" },
      { key: "people", label: <CategoryBadge category="people_management" />, value: 50, text: "2 of 4" },
      { key: "design", label: <CategoryBadge category="system_design" />, value: 20, text: "1 of 5", fill: "warning" },
    ],
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

export const RatesWithTooFew: Story = {
  args: {
    label: "Pass rate with prep notes and without",
    max: 100,
    rows: [
      { key: "with", label: "With prep notes", value: 79, text: "11 of 14" },
      { key: "without", label: "Without", value: 44, text: "4 of 9", fill: "muted" },
      { key: "none", label: "Unknown", value: null, text: "Too few to tell yet" },
    ],
  },
  play: async ({ canvas }) => {
    const items = within(canvas.getByRole("list", { name: "Pass rate with prep notes and without" })).getAllByRole("listitem");
    // Out of 100, not of the longest bar; a row with too few has its words in place of a bar.
    await expect(items[0].querySelector<HTMLElement>(".bg-brand")!.style.width).toBe("79%");
    await expect(items[1].querySelector(".bg-line-brand-subtle")).not.toBeNull();
    await expect(items[2]).toHaveTextContent(/^UnknownToo few to tell yet$/);
    await expect(items[2].querySelector(".rounded-full")).toBeNull();
  },
};

export const Weeks: Story = {
  render: () => <WeekBars weeks={weeks} label="Applications sent each week" />,
  play: async ({ canvas }) => {
    const bars = within(canvas.getByRole("list", { name: "Applications sent each week" })).getAllByRole("listitem");
    await expect(bars).toHaveLength(12);
    // Each week's sentence for a screen reader, with all three numbers, then the count printed over its bar.
    await expect(bars.at(-2)).toHaveTextContent(/^Week of Nov 9: 3 applications, 1 heard back, 0 no reply, 2 too new to tell3$/);
    await expect(bars[0]).toHaveTextContent(/^Week of Aug 31: 0 applications, 0 heard back, 0 no reply, 0 too new to tell$/);
    await expect(bars.at(-1)).toHaveTextContent(/^This week: 0 applications/);
    await expect(canvas.getByText("Too new to tell")).toBeVisible();
  },
};

export const WeeksNarrow: Story = {
  ...Weeks,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

export const Table: Story = {
  render: () => <ReportTable label="How far your applications get" head={["Step", "Applications"]} rows={barCells(rows)} />,
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "How far your applications get" });
    await expect(within(table).getAllByRole("row")).toHaveLength(rows.length + 1);
  },
};
