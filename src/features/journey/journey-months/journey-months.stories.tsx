import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { interviewsByMonth, type InterviewsByMonth } from "@/lib/journey";
import { journey, NARROW, NOW } from "@/test/pages";
import { JourneyMonths } from "@/features/journey/journey-months/journey-months";

// The journey's Interviews each month, from Alex's journey at the stories' fixed today.

const months = interviewsByMonth(journey, NOW) as InterviewsByMonth;

/** Six months, as a search that started long ago shows them, this one with two so far. */
const sixMonths: InterviewsByMonth = {
  months: [4, 7, 10, 6, 3, 2].map((count, i) => ({ start: new Date(2026, 5 + i, 1), count, current: i === 5 })),
  interviews: 32,
  companies: 14,
  line: "32 interviews with 14 companies since June",
};

const meta = {
  component: JourneyMonths,
  args: { months },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof JourneyMonths>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FromTheJourney: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Interviews each month" })).toBeVisible();
    await expect(canvas.getByText(months.line)).toBeVisible();
    const bars = within(canvas.getByRole("list", { name: "Interviews completed each month" })).getAllByRole("listitem");
    await expect(bars).toHaveLength(months.months.length);
    await expect(bars.at(-1)).toHaveTextContent(/so far:/);
  },
};

export const SixMonths: Story = {
  args: { months: sixMonths },
  play: async ({ canvas }) => {
    const bars = within(canvas.getByRole("list", { name: "Interviews completed each month" })).getAllByRole("listitem");
    await expect(bars.map((bar) => bar.textContent)).toEqual([
      "June: 4 interviews4",
      "July: 7 interviews7",
      "August: 10 interviews10",
      "September: 6 interviews6",
      "October: 3 interviews3",
      "November so far: 2 interviews2",
    ]);
  },
};

export const SixMonthsPhone: Story = {
  ...NARROW,
  args: { months: sixMonths },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
