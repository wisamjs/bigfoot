import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { ColumnBars, type Column } from "@/components/shared/column-bars/column-bars";

// Reports' weeks and the journey's months both draw their bars with ColumnBars.

const COUNTS = [4, 7, 10, 2];
const MONTHS = ["Sep", "Oct", "Nov", "Dec"];
const columns: Column[] = COUNTS.map((count, i) => {
  const current = i === COUNTS.length - 1;
  return { key: MONTHS[i], count, current, name: `${MONTHS[i]}${current ? " so far" : ""}: ${count} interviews`, label: MONTHS[i] };
});

const meta = {
  component: ColumnBars,
  args: { columns, label: "Interviews each month" },
  decorators: [(Story) => <div className="max-w-xl rounded-card bg-card p-6">{Story()}</div>],
} satisfies Meta<typeof ColumnBars>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Counted: Story = {
  play: async ({ canvas }) => {
    const bars = within(canvas.getByRole("list", { name: "Interviews each month" })).getAllByRole("listitem");
    // Each column's sentence for a screen reader, then the count printed over its bar.
    await expect(bars.map((bar) => bar.textContent)).toEqual([
      "Sep: 4 interviews4",
      "Oct: 7 interviews7",
      "Nov: 10 interviews10",
      "Dec so far: 2 interviews2",
    ]);
  },
};

export const Uncounted: Story = {
  args: { counted: false },
  play: async ({ canvas }) => {
    const bars = within(canvas.getByRole("list", { name: "Interviews each month" })).getAllByRole("listitem");
    await expect(bars[0]).toHaveTextContent(/^Sep: 4 interviews$/);
  },
};

export const Zeroes: Story = { args: { columns: columns.map((column) => ({ ...column, count: 0 })) } };

export const Narrow: Story = { ...Counted, globals: { viewport: { value: "mobile1", isRotated: false } } };
