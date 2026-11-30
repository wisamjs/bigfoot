import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { weekOf } from "@/lib/calendar";
import { DayGrid, MonthGrid, type DayMark } from "@/components/ui/month-grid/month-grid";
import { Card } from "@/components/ui/card/card";

// A fixed "today", so the stories look the same whichever day they run.
const today = new Date(2026, 10, 18);
const month = new Date(2026, 10, 1);

const marks = new Map<string, DayMark>([
  ["2026-11-05", { dot: "bg-body-subtle", label: "1 interview" }],
  ["2026-11-18", { dot: "bg-tone-blue-fg", label: "1 interview" }],
  ["2026-11-24", { dot: "bg-tone-blue-fg", label: "2 interviews" }],
]);

const meta = {
  component: MonthGrid,
  args: { id: "story", month, today, marks, onStep: fn() },
  // In a card, as both calendars are.
  decorators: [(Story) => <Card className="flex max-w-md flex-col gap-3 p-4 sm:p-6">{Story()}</Card>],
} satisfies Meta<typeof MonthGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Read-only, as the journey shows it: marked days tinted with their dot, today outlined. */
export const ReadOnly: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "November 2026" })).toHaveAttribute("aria-live", "polite");
    await expect(canvas.getByText("Tuesday, November 24, 2 interviews")).toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: /November 24/ })).not.toBeInTheDocument();
  },
};

/** The arrows go a month back or on. */
export const Arrows: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Next month" }));
    await expect(args.onStep).toHaveBeenCalledWith(1);
    await userEvent.click(canvas.getByRole("button", { name: "Previous month" }));
    await expect(args.onStep).toHaveBeenCalledWith(-1);
  },
};

/** Days to pick, as Home shows them: each day of the month is a button, the picked one filled with the brand colour. */
export const Picking: Story = {
  args: { picking: { picked: "2026-11-24", onPick: fn() } },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("button", { name: "Tuesday, November 24, 2 interviews" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(canvas.getByRole("button", { name: "Friday, November 20" }));
    await expect(args.picking?.onPick).toHaveBeenCalledWith("2026-11-20");
  },
};

/** Tab reaches each day to pick in turn, and the focused one shows the brand outline. */
export const Focused: Story = {
  args: { picking: { picked: "2026-11-18", onPick: fn() } },
  play: async ({ canvas, userEvent }) => {
    canvas.getByRole("button", { name: "Tuesday, November 17" }).focus();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Wednesday, November 18, 1 interview" })).toHaveFocus();
  },
};

/** No marks: every day plain, today still outlined. */
export const Empty: Story = { args: { marks: new Map() } };

/** One week on its own, Home's phone row of this week. */
export const OneWeek: Story = {
  render: (args) => (
    <DayGrid
      label="This week"
      weeks={[weekOf(today)]}
      marks={args.marks}
      today={args.today}
      picking={{ picked: "2026-11-18", onPick: fn() }}
    />
  ),
};
