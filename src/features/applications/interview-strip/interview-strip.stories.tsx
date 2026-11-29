import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { InterviewStrip, type StripInterview } from "@/features/applications/interview-strip/interview-strip";

// An application's interviews as the applications list and the journey's Where things stand draw
// them: a mark per interview and "2 of 4" beside it. The marks are aria-hidden, so the play
// functions find them by their data-mark attribute.
const done: StripInterview = { completed: true, at: "2026-11-02T15:00:00Z" };
const ahead: StripInterview = { completed: false, at: "2026-12-02T15:00:00Z" };
const tbd: StripInterview = { completed: false, at: null };

const meta = {
  component: InterviewStrip,
  args: { interviews: [done, done, ahead, ahead], status: "in_progress" },
  argTypes: { status: { control: "inline-radio", options: ["in_progress", "done"] } },
  decorators: [(Story) => <div className="inline-flex rounded-card bg-card p-5">{Story()}</div>],
} satisfies Meta<typeof InterviewStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

function marks(canvasElement: HTMLElement) {
  return [...canvasElement.querySelectorAll("[data-mark]")].map((mark) => mark.className);
}

/** Two of four completed: green, then the next in the brand colour, then the later one muted. */
export const InProgress: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("2 of 4")).toBeVisible();
    await expect(canvas.getByText("2 of 4 interviews completed")).toHaveClass("sr-only");
    const [first, second, next, later] = marks(canvasElement);
    await expect(first).toContain("bg-fg-success-strong");
    await expect(second).toContain("bg-fg-success-strong");
    await expect(next).toContain("bg-brand");
    await expect(later).toContain("bg-line-medium");
  },
};

/** The next round has no date yet (BIG-221): its mark is dashed in the brand colour. */
export const NextRoundDateTbd: Story = {
  args: { interviews: [done, tbd] },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("1 of 2")).toBeVisible();
    await expect(marks(canvasElement)[1]).toContain("repeating-linear-gradient");
  },
};

/** A Done application, an Offer among them: completed marks grey, and one that never took place a dashed outline (BIG-222). */
export const Done: Story = {
  args: { interviews: [done, done, tbd], status: "done" },
  play: async ({ canvasElement }) => {
    const [first, second, abandoned] = marks(canvasElement);
    await expect(first).toContain("bg-tone-gray-fg");
    await expect(second).toContain("bg-tone-gray-fg");
    await expect(abandoned).toContain("border-dashed");
  },
};

/** One interview: "1 of 1", and screen readers hear "interview", not "interviews". */
export const OneInterview: Story = {
  args: { interviews: [done] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("1 of 1 interview completed")).toBeInTheDocument();
  },
};

/** Many rounds wrap rather than overflow a phone's row. */
export const ManyRounds: Story = {
  args: { interviews: [done, done, done, done, done, done, ahead, ahead, tbd] },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  decorators: [(Story) => <div className="w-40">{Story()}</div>],
};

/** No interviews: nothing at all. */
export const NoInterviews: Story = {
  args: { interviews: [] },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("[data-mark]")).toBeNull();
    await expect(canvasElement.textContent).toBe("");
  },
};
