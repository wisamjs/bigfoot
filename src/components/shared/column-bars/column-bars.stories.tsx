import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { ColumnBars, ColumnLegend, type Column } from "@/components/shared/column-bars/column-bars";

// Reports' weeks and the journey's months both draw their bars with ColumnBars.

const COUNTS = [4, 7, 10, 2];
const MONTHS = ["Sep", "Oct", "Nov", "Dec"];
const columns: Column[] = COUNTS.map((count, i) => {
  const current = i === COUNTS.length - 1;
  return {
    key: MONTHS[i],
    segments: [{ value: count, fill: current ? "brand-faded" : "brand" }],
    name: `${MONTHS[i]}${current ? " so far" : ""}: ${count} interviews`,
    label: MONTHS[i],
  };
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

export const Zeroes: Story = {
  args: { columns: columns.map((column) => ({ ...column, segments: column.segments.map((segment) => ({ ...segment, value: 0 })) })) },
};

// Reports' weeks: heard back, then no reply, then too new to tell in a dashed outline, over each other.
const STACKS = [
  [2, 1, 0],
  [1, 3, 0],
  [0, 1, 2],
  [0, 0, 3],
];
const stacked: Column[] = STACKS.map(([heard, none, fresh], i) => ({
  key: MONTHS[i],
  segments: [
    { value: heard, fill: "brand" },
    { value: none, fill: "muted" },
    { value: fresh, fill: "dashed" },
  ],
  name: `${MONTHS[i]}: ${heard} heard back, ${none} no reply, ${fresh} too new to tell`,
  label: MONTHS[i],
}));

export const Stacked: Story = {
  args: { columns: stacked, label: "Applications sent each week" },
  render: (args) => (
    <div className="flex flex-col gap-4">
      <ColumnLegend
        items={[
          { fill: "brand", label: "Heard back" },
          { fill: "muted", label: "No reply" },
          { fill: "dashed", label: "Too new to tell" },
        ]}
      />
      <ColumnBars {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const bars = within(canvas.getByRole("list", { name: "Applications sent each week" })).getAllByRole("listitem");
    // The count over each bar is all its parts together.
    await expect(bars.map((bar) => bar.textContent)).toEqual([
      "Sep: 2 heard back, 1 no reply, 0 too new to tell3",
      "Oct: 1 heard back, 3 no reply, 0 too new to tell4",
      "Nov: 0 heard back, 1 no reply, 2 too new to tell3",
      "Dec: 0 heard back, 0 no reply, 3 too new to tell3",
    ]);
  },
};

export const Narrow: Story = { ...Counted, globals: { viewport: { value: "mobile1", isRotated: false } } };

export const Short: Story = {
  args: { short: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("list", { name: "Interviews each month" })).toHaveClass("h-24");
  },
};
