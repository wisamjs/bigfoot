import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { BarRows, ReportTable, WeekBars } from "@/features/reports/report-charts/report-charts";
import type { Week } from "@/lib/reports";

// Fixed weeks, Monday first, the last this week, as Reports draws them.
const COUNTS = [0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 3, 0];
const weeks: Week[] = COUNTS.map((count, i) => {
  const start = new Date(2026, 7, 31 + 7 * i);
  const current = i === COUNTS.length - 1;
  return { start, count, current, label: current ? "Now" : start.toLocaleDateString("en-CA", { month: "short", day: "numeric" }) };
});

const rows = [
  { key: "saved", label: "Postings saved", value: 10, text: "10" },
  { key: "applied", label: "Applied", value: 8, text: "8" },
  { key: "heard", label: "Heard back", value: 6, text: "6" },
  { key: "interviewed", label: "Interviewed", value: 5, text: "5" },
  { key: "offer", label: "Offer", value: 1, text: "1" },
];

const meta = {
  component: BarRows,
  args: { rows, label: "From posting to Offer", fading: true },
  decorators: [(Story) => <div className="max-w-xl rounded-card bg-card p-6">{Story()}</div>],
} satisfies Meta<typeof BarRows>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Bars: Story = {
  play: async ({ canvas }) => {
    const list = canvas.getByRole("list", { name: "From posting to Offer" });
    await expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Postings saved10", "Applied8", "Heard back6", "Interviewed5", "Offer1"]);
  },
};

export const Zeroes: Story = { args: { rows: rows.map((row) => ({ ...row, value: 0, text: "0" })) } };

export const Weeks: Story = {
  render: () => <WeekBars weeks={weeks} label="Applications sent each week" />,
  play: async ({ canvas }) => {
    const bars = within(canvas.getByRole("list", { name: "Applications sent each week" })).getAllByRole("listitem");
    await expect(bars).toHaveLength(12);
    // Each week's sentence for a screen reader, then the count printed over its bar.
    await expect(bars.at(-2)).toHaveTextContent(/^Week of Nov 9: 3 applications3$/);
    await expect(bars[0]).toHaveTextContent(/^Week of Aug 31: 0 applications$/);
    await expect(bars.at(-1)).toHaveTextContent(/^This week: 0 applications$/);
  },
};

export const WeeksNarrow: Story = {
  ...Weeks,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

export const Table: Story = {
  render: () => <ReportTable label="From posting to Offer" head={["Step", "Roles"]} rows={rows} />,
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "From posting to Offer" });
    await expect(within(table).getAllByRole("row")).toHaveLength(rows.length + 1);
  },
};
