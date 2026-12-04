import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { InterviewStrip, type StripInterview } from "@/components/shared/interview-strip/interview-strip";

// An application's interviews as the applications list and the journey's Where things stand draw
// them: a mark per interview and "2 of 4" beside it. The marks are aria-hidden, so the play
// functions find them by their data-mark attribute.
const done: StripInterview = { completed: true, at: "2026-11-02T15:00:00Z" };
const ahead: StripInterview = { completed: false, at: "2026-12-02T15:00:00Z" };
const tbd: StripInterview = { completed: false, at: null };
const cancelled: StripInterview = { completed: false, at: "2026-12-02T15:00:00Z", cancelled: true };
const cancelledTbd: StripInterview = { completed: false, at: null, cancelled: true };

const meta = {
  component: InterviewStrip,
  args: { interviews: [done, done, ahead, ahead], status: "active" },
  argTypes: { status: { control: "inline-radio", options: ["active", "closed"] } },
  decorators: [(Story) => <div className="inline-flex rounded-card bg-card p-5">{Story()}</div>],
} satisfies Meta<typeof InterviewStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

function marks(canvasElement: HTMLElement) {
  return [...canvasElement.querySelectorAll("[data-mark]")].map((mark) => mark.className);
}

export const Active: Story = {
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

export const NextRoundDateTbd: Story = {
  args: { interviews: [done, tbd] },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("1 of 2")).toBeVisible();
    await expect(marks(canvasElement)[1]).toContain("repeating-linear-gradient");
  },
};

export const Closed: Story = {
  args: { interviews: [done, done, cancelled, cancelledTbd], status: "closed" },
  play: async ({ canvasElement }) => {
    const [first, second, withDate, withoutDate] = marks(canvasElement);
    await expect(first).toContain("bg-tone-gray-fg");
    await expect(second).toContain("bg-tone-gray-fg");
    await expect(withDate).toContain("border-dashed");
    await expect(withoutDate).toContain("border-dashed");
  },
};

export const CancelledWhileActive: Story = {
  args: { interviews: [done, cancelled, ahead] },
  play: async ({ canvasElement }) => {
    const [, called, next] = marks(canvasElement);
    await expect(called).toContain("border-dashed");
    await expect(next).toContain("bg-brand");
  },
};

export const OneInterview: Story = {
  args: { interviews: [done] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("1 of 1 interview completed")).toBeInTheDocument();
  },
};

export const ManyRounds: Story = {
  args: { interviews: [done, done, done, done, done, done, ahead, ahead, tbd] },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  decorators: [(Story) => <div className="w-40">{Story()}</div>],
};

export const NoInterviews: Story = {
  args: { interviews: [] },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("[data-mark]")).toBeNull();
    await expect(canvasElement.textContent).toBe("");
  },
};
