import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent } from "storybook/test";
import { journeyInterviews, upcomingJourneyInterviews } from "@/lib/journey";
import { journey, NARROW, NOW } from "@/test/pages";
import { JourneyCalendar } from "@/features/journey/journey-calendar/journey-calendar";

// The journey's Interviews card, from Alex's journey at the stories' fixed today: the month's grid,
// and the upcoming interviews after the next.

const interviews = journeyInterviews(journey.applications);
const [, ...after] = upcomingJourneyInterviews(journey.applications, NOW);

const meta = {
  component: JourneyCalendar,
  args: { interviews, upcoming: after, now: NOW },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof JourneyCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Wide: Story = {
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Interviews" })).toBeVisible();
    await expect(canvas.getByRole("table", { name: "November 2026" })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Show month" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("heading", { name: "After that" })).toBeVisible();
    await expect(canvas.getByText(after[0].interview.title)).toBeVisible();
    // Read-only: a viewer can't open an interview.
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
  },
};

export const Phone: Story = {
  ...NARROW,
  play: async ({ canvas, canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
    await expect(canvas.queryByRole("table", { name: "November 2026" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Show month" }));
    await expect(canvas.getByRole("table", { name: "November 2026" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Hide month" })).toHaveAttribute("aria-expanded", "true");
  },
};

export const NextMonth: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: /next month/i }));
    await expect(canvas.getByRole("table", { name: "December 2026" })).toBeVisible();
  },
};

export const Empty: Story = {
  args: { interviews: [], upcoming: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("table", { name: "November 2026" })).toBeVisible();
    await expect(canvas.getByText("Nothing else booked yet.")).toBeVisible();
  },
};

export const EmptyPhone: Story = {
  ...NARROW,
  args: Empty.args,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Nothing else booked yet.")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Show month" })).toBeVisible();
  },
};
